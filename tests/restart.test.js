import { mkdtemp, rm } from 'node:fs/promises'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const processes = new Set()
const temporaryDirectories = []
const gracefulShutdownTimeoutMs = 1_000

afterEach(async () => {
  await Promise.all([...processes].map((child) => stopServer(child, { expectGracefulExit: false })))
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })))
})

async function availablePort() {
  const listener = createServer()
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const { port } = listener.address()
  await new Promise((resolve) => listener.close(resolve))
  return port
}

async function waitForHealth(baseUrl) {
  let lastError
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`)
      if (response.ok) return
      lastError = new Error(`Health check returned ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw lastError ?? new Error('Server did not become healthy')
}

async function startServer(databasePath) {
  const port = await availablePort()
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_PATH: databasePath },
    stdio: 'ignore',
  })
  processes.add(child)
  const baseUrl = `http://127.0.0.1:${port}`
  await waitForHealth(baseUrl)
  return { baseUrl, child }
}

async function stopServer(child, { expectGracefulExit = true } = {}) {
  if (!processes.has(child)) return
  if (child.exitCode !== null || child.signalCode !== null) {
    processes.delete(child)
    return
  }

  const exited = once(child, 'exit')
  child.kill('SIGTERM')
  let timeout
  const exitedGracefully = await Promise.race([
    exited.then(() => true),
    new Promise((resolve) => {
      timeout = setTimeout(() => resolve(false), gracefulShutdownTimeoutMs)
    }),
  ])
  clearTimeout(timeout)
  if (!exitedGracefully) child.kill('SIGKILL')
  const [code, signal] = await exited
  processes.delete(child)
  if (expectGracefulExit) {
    expect(signal).toBeNull()
    expect(code).toBe(0)
  }
}

function json(method, body) {
  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

describe('server restart persistence', () => {
  it('keeps an unresponsive child tracked until cleanup force-terminates it', async () => {
    const child = spawn(process.execPath, ['--input-type=module', '--eval', `
      process.on('SIGTERM', () => {})
      process.stdout.write('ready\\n')
      setInterval(() => {}, 1_000)
    `], { stdio: ['ignore', 'pipe', 'ignore'] })
    await once(child.stdout, 'data')
    processes.add(child)

    let stopping
    try {
      stopping = stopServer(child, { expectGracefulExit: false })
      void stopping.catch(() => {})
      expect(processes.has(child)).toBe(true)

      await stopping
      expect(child.signalCode).toBe('SIGKILL')
      expect(processes.has(child)).toBe(false)
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit')
        child.kill('SIGKILL')
        await exited
      }
      processes.delete(child)
    }
  }, 2_000)

  it('keeps HTTP-created interviews and practice attempts after a child-process restart', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'interview-prep-restart-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'interviews.db')
    const first = await startServer(databasePath)

    const createInterview = await fetch(`${first.baseUrl}/api/interviews`, json('POST', {
      company: 'Restart Logistics',
      role: 'Operations Intern',
      interviewType: 'behavioral',
      dateTime: '2026-10-15T09:00:00.000Z',
      jobDescription: 'Coordinate inventory operations.',
      notes: 'Ask about rotations.',
    }))
    expect(createInterview.status).toBe(201)
    const interview = await createInterview.json()

    const questions = await fetch(`${first.baseUrl}/api/questions`)
    expect(questions.status).toBe(200)
    const question = (await questions.json())[0]
    const createAttempt = await fetch(`${first.baseUrl}/api/practice-attempts`, json('POST', {
      interviewId: interview.id,
      questionId: question.id,
      answer: 'I would start by understanding the inventory constraints.',
      confidence: 4,
    }))
    expect(createAttempt.status).toBe(201)
    const practiceAttempt = await createAttempt.json()

    const readiness = await fetch(`${first.baseUrl}/api/interviews/${interview.id}/readiness`)
    expect(readiness.status).toBe(200)
    const firstReadiness = await readiness.json()
    const milestone = firstReadiness.milestones[0]
    const completeMilestone = await fetch(
      `${first.baseUrl}/api/interviews/${interview.id}/milestones/${milestone.id}`,
      json('PATCH', { completed: true }),
    )
    expect(completeMilestone.status).toBe(200)

    const review = await fetch(`${first.baseUrl}/api/practice-attempts/${practiceAttempt.id}/quality`, json('PATCH', {
      directAnswer: 2,
      specificExample: 2,
      ownership: 1,
      result: 2,
      clarity: 1,
    }))
    expect(review.status).toBe(200)

    const secondInterviewResponse = await fetch(`${first.baseUrl}/api/interviews`, json('POST', {
      company: ' restart logistics ',
      role: 'Data Analyst',
      interviewType: 'technical',
      dateTime: '2026-10-16T09:00:00.000Z',
      jobDescription: 'Analyze operations data.',
      notes: '',
    }))
    expect(secondInterviewResponse.status).toBe(201)
    const companies = await fetch(`${first.baseUrl}/api/companies`)
    const company = (await companies.json()).find((item) => item.displayName === 'Restart Logistics')
    const workspace = await fetch(`${first.baseUrl}/api/companies/${company.id}`)
    const workspaceBody = await workspace.json()
    const analystRole = workspaceBody.roles.find((role) => role.roleName === 'Data Analyst')
    const companyUpdate = await fetch(`${first.baseUrl}/api/companies/${company.id}`, json('PUT', {
      facts: 'A logistics company serving regional distribution networks.',
      talkingPoints: 'Connect process improvement to reliable service.',
      questionsToAsk: 'How does the team measure operational impact?',
    }))
    expect(companyUpdate.status).toBe(200)
    const roleUpdate = await fetch(`${first.baseUrl}/api/companies/${company.id}/roles/${analystRole.id}`, json('PUT', {
      requirements: 'Use data to investigate process performance.',
      talkingPoints: 'Explain a concrete analysis and measurable result.',
      questionsToAsk: 'What data would I work with first?',
    }))
    expect(roleUpdate.status).toBe(200)

    await stopServer(first.child)
    const second = await startServer(databasePath)

    const persistedInterview = await fetch(`${second.baseUrl}/api/interviews/${interview.id}`)
    expect(persistedInterview.status).toBe(200)
    expect(await persistedInterview.json()).toMatchObject({
      id: interview.id,
      company: 'Restart Logistics',
      role: 'Operations Intern',
    })

    const persistedAttempt = await fetch(`${second.baseUrl}/api/practice-attempts/${practiceAttempt.id}`)
    expect(persistedAttempt.status).toBe(200)
    expect(await persistedAttempt.json()).toMatchObject({
      id: practiceAttempt.id,
      interviewId: interview.id,
      questionId: question.id,
      answer: 'I would start by understanding the inventory constraints.',
      confidence: 4,
    })

    const persistedReadiness = await fetch(`${second.baseUrl}/api/interviews/${interview.id}/readiness`)
    expect(persistedReadiness.status).toBe(200)
    const persistedReadinessBody = await persistedReadiness.json()
    expect(persistedReadinessBody.milestones[0]).toMatchObject({ id: milestone.id, completed: true })
    expect(persistedReadinessBody.quality).toMatchObject({ reviewedCount: 1, averageScore: 8, answerQualityPercentage: 80 })

    const persistedQuestions = await fetch(`${second.baseUrl}/api/questions`)
    expect((await persistedQuestions.json())[0].exampleAnswer).toEqual(expect.any(String))

    const persistedCompanies = await fetch(`${second.baseUrl}/api/companies`)
    const persistedCompany = (await persistedCompanies.json()).find((item) => item.id === company.id)
    expect(persistedCompany).toMatchObject({ displayName: 'Restart Logistics', roleCount: 2 })
    const persistedWorkspace = await fetch(`${second.baseUrl}/api/companies/${company.id}`)
    const persistedWorkspaceBody = await persistedWorkspace.json()
    expect(persistedWorkspaceBody.company.facts).toContain('regional distribution')
    expect(persistedWorkspaceBody.roles.find((role) => role.id === analystRole.id).requirements).toContain('process performance')
  }, 20_000)
})
