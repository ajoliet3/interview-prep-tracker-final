import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { createDatabase } from '../server/db.js'

let database
let server
let baseUrl

beforeEach(async () => {
  database = createDatabase(':memory:')
  server = createApp(database.db).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterEach(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  database.close()
})

async function request(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options)
  const text = await response.text()
  return { response, body: text ? JSON.parse(text) : undefined }
}

function json(method, body) {
  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

const interview = {
  company: 'Acme Logistics',
  role: 'Operations Intern',
  interviewType: 'behavioral',
  dateTime: '2026-10-15T09:00:00.000Z',
  jobDescription: '',
  notes: '',
}

describe('HTTP API', () => {
  it('reports health', async () => {
    const { response, body } = await request('/api/health')

    expect(response.status).toBe(200)
    expect(body).toEqual({ status: 'ok' })
  })

  it('creates, lists, reads, updates, and deletes interviews', async () => {
    const created = await request('/api/interviews', json('POST', interview))
    expect(created.response.status).toBe(201)
    expect(created.body).toMatchObject({ ...interview, id: expect.any(Number) })

    const listed = await request('/api/interviews')
    expect(listed.body).toHaveLength(1)
    expect(listed.body[0].id).toBe(created.body.id)

    const read = await request(`/api/interviews/${created.body.id}`)
    expect(read.body).toMatchObject(interview)

    const changed = { ...interview, company: 'Better Logistics', notes: 'Ask about rotations.' }
    const updated = await request(`/api/interviews/${created.body.id}`, json('PUT', changed))
    expect(updated.response.status).toBe(200)
    expect(updated.body).toMatchObject(changed)

    const removed = await request(`/api/interviews/${created.body.id}`, { method: 'DELETE' })
    expect(removed.response.status).toBe(204)
    expect((await request('/api/interviews')).body).toEqual([])
  })

  it('validates interviews and reports missing records', async () => {
    const invalid = await request('/api/interviews', json('POST', { ...interview, company: '  ' }))
    expect(invalid.response.status).toBe(400)
    expect(invalid.body).toEqual({ error: 'company is required' })

    const missing = await request('/api/interviews/999')
    expect(missing.response.status).toBe(404)
    expect(missing.body).toEqual({ error: 'Interview not found' })

    for (const id of ['not-an-id', '0', '-1']) {
      const malformed = await request(`/api/interviews/${id}`)
      expect(malformed.response.status).toBe(400)
      expect(malformed.body).toEqual({ error: 'Interview ID must be a positive integer' })
    }
  })

  it('rejects invalid interview dates on creation and update', async () => {
    const invalidCreate = await request('/api/interviews', json('POST', {
      ...interview,
      dateTime: 'not-a-date',
    }))
    expect(invalidCreate.response.status).toBe(400)
    expect(invalidCreate.body).toEqual({ error: 'dateTime must be a valid date and time' })

    const created = await request('/api/interviews', json('POST', interview))
    const invalidUpdate = await request(`/api/interviews/${created.body.id}`, json('PUT', {
      ...interview,
      dateTime: '2026-02-30T09:00:00.000Z',
    }))
    expect(invalidUpdate.response.status).toBe(400)
    expect(invalidUpdate.body).toEqual({ error: 'dateTime must be a valid date and time' })
  })

  it('returns ranked recommendations for an existing interview', async () => {
    const created = await request('/api/interviews', json('POST', interview))

    const recommendations = await request(`/api/interviews/${created.body.id}/recommendations`)
    expect(recommendations.response.status).toBe(200)
    expect(recommendations.body).toMatchObject({
      interviewId: created.body.id,
      recommendations: expect.arrayContaining([
        expect.objectContaining({
          category: 'behavioral',
          lastPracticedAt: null,
          bestConfidence: null,
          reasons: expect.arrayContaining(['Never practiced', 'Matches this interview']),
        }),
      ]),
    })

    const missing = await request('/api/interviews/999/recommendations')
    expect(missing.response.status).toBe(404)
    expect(missing.body).toEqual({ error: 'Interview not found' })
  })

  it('returns a dashboard with sorted upcoming interviews and category progress', async () => {
    const now = Date.now()
    const later = await request('/api/interviews', json('POST', {
      ...interview,
      dateTime: new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString(),
    }))
    const sooner = await request('/api/interviews', json('POST', {
      ...interview,
      company: 'Earlier Logistics',
      dateTime: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    }))

    const dashboard = await request('/api/dashboard')

    expect(dashboard.response.status).toBe(200)
    expect(dashboard.body.upcomingInterviews.map((item) => item.id)).toEqual([sooner.body.id, later.body.id])
    expect(dashboard.body.needsPractice).not.toHaveLength(0)
    expect(dashboard.body.categoryProgress).toEqual(expect.arrayContaining([
      { category: 'behavioral', practiced: 0, total: 2 },
    ]))
  })

  it('creates, lists, reads, updates, and deletes custom questions', async () => {
    const question = { prompt: 'How do you prioritize work?', category: 'behavioral' }
    const created = await request('/api/questions', json('POST', question))
    expect(created.response.status).toBe(201)
    expect(created.body).toMatchObject({ ...question, source: 'custom' })

    const listed = await request('/api/questions')
    expect(listed.body).toEqual(expect.arrayContaining([expect.objectContaining({ id: created.body.id })]))

    const read = await request(`/api/questions/${created.body.id}`)
    expect(read.body).toMatchObject(question)

    const changed = { prompt: 'How do you prioritize competing work?', category: 'technical/analytics' }
    const updated = await request(`/api/questions/${created.body.id}`, json('PUT', changed))
    expect(updated.response.status).toBe(200)
    expect(updated.body).toMatchObject(changed)

    const removed = await request(`/api/questions/${created.body.id}`, { method: 'DELETE' })
    expect(removed.response.status).toBe(204)
  })

  it('validates questions and protects starter questions', async () => {
    const invalid = await request('/api/questions', json('POST', { prompt: ' ', category: 'behavioral' }))
    expect(invalid.response.status).toBe(400)
    expect(invalid.body).toEqual({ error: 'prompt is required' })

    const unsupported = await request('/api/questions', json('POST', {
      prompt: 'A valid prompt',
      category: 'unsupported',
    }))
    expect(unsupported.response.status).toBe(400)
    expect(unsupported.body).toEqual({ error: 'category is not supported' })

    const starter = (await request('/api/questions')).body.find((question) => question.source === 'starter')
    const update = await request(`/api/questions/${starter.id}`, json('PUT', {
      prompt: 'Changed',
      category: 'behavioral',
    }))
    expect(update.response.status).toBe(400)
    expect(update.body).toEqual({ error: 'Starter questions cannot be edited' })

    const deletion = await request(`/api/questions/${starter.id}`, { method: 'DELETE' })
    expect(deletion.response.status).toBe(400)
    expect(deletion.body).toEqual({ error: 'Starter questions cannot be deleted' })
  })

  it('reports duplicate question prompts as a conflict', async () => {
    const question = { prompt: 'How do you prioritize work?', category: 'behavioral' }
    const created = await request('/api/questions', json('POST', question))
    expect(created.response.status).toBe(201)

    const duplicate = await request('/api/questions', json('POST', question))
    expect(duplicate.response.status).toBe(409)
    expect(duplicate.body).toEqual({ error: 'A question with this prompt already exists' })

    const other = await request('/api/questions', json('POST', {
      prompt: 'How do you communicate a delay?',
      category: 'behavioral',
    }))
    const duplicateUpdate = await request(`/api/questions/${other.body.id}`, json('PUT', question))
    expect(duplicateUpdate.response.status).toBe(409)
    expect(duplicateUpdate.body).toEqual({ error: 'A question with this prompt already exists' })
  })

  it('creates and retrieves attempts with validated IDs, answers, and confidence', async () => {
    const createdInterview = await request('/api/interviews', json('POST', interview))
    const question = (await request('/api/questions')).body[0]
    const attempt = {
      interviewId: createdInterview.body.id,
      questionId: question.id,
      answer: 'I would first understand the constraints.',
      confidence: 4,
    }

    const created = await request('/api/practice-attempts', json('POST', attempt))
    expect(created.response.status).toBe(201)
    expect(created.body).toMatchObject(attempt)
    expect(created.body.createdAt).toEqual(expect.any(String))

    const listed = await request(`/api/practice-attempts?interviewId=${attempt.interviewId}`)
    expect(listed.body).toHaveLength(1)
    expect(listed.body[0]).toMatchObject(attempt)

    const invalid = await request('/api/practice-attempts', json('POST', { ...attempt, answer: '' }))
    expect(invalid.response.status).toBe(400)
    expect(invalid.body).toEqual({ error: 'answer is required' })

    const invalidConfidence = await request('/api/practice-attempts', json('POST', {
      ...attempt,
      confidence: 6,
    }))
    expect(invalidConfidence.response.status).toBe(400)
    expect(invalidConfidence.body).toEqual({ error: 'confidence must be an integer from 1 to 5' })

    const unknownInterview = await request('/api/practice-attempts', json('POST', { ...attempt, interviewId: 999 }))
    expect(unknownInterview.response.status).toBe(404)
    expect(unknownInterview.body).toEqual({ error: 'Interview not found' })
  })

  it('supports example answers, milestones, and separate answer-quality reviews', async () => {
    const starter = (await request('/api/questions')).body.find((question) => question.source === 'starter')
    expect(starter.exampleAnswer).toEqual(expect.any(String))
    expect(starter.exampleAnswer.length).toBeGreaterThan(20)

    const custom = await request('/api/questions', json('POST', {
      prompt: 'How do you organize a busy week?',
      category: 'behavioral',
      exampleAnswer: 'I prioritize by deadline and impact, then communicate trade-offs early.',
    }))
    expect(custom.body.exampleAnswer).toContain('prioritize')

    const createdInterview = await request('/api/interviews', json('POST', interview))
    const readiness = await request(`/api/interviews/${createdInterview.body.id}/readiness`)
    expect(readiness.body.milestones).toHaveLength(5)
    expect(readiness.body.milestones.every((milestone) => milestone.completed === false)).toBe(true)
    expect(readiness.body.quality.answerQualityPercentage).toBeNull()
    expect(readiness.body.readiness.status).toBe('in-progress')

    const milestone = readiness.body.milestones[0]
    const toggled = await request(
      `/api/interviews/${createdInterview.body.id}/milestones/${milestone.id}`,
      json('PATCH', { completed: true }),
    )
    expect(toggled.body).toMatchObject({ id: milestone.id, completed: true })

    const createdAttempt = await request('/api/practice-attempts', json('POST', {
      interviewId: createdInterview.body.id,
      questionId: starter.id,
      answer: 'I organized the team around a clear decision and result.',
      confidence: 2,
    }))
    const reviewed = await request(`/api/practice-attempts/${createdAttempt.body.id}/quality`, json('PATCH', {
      directAnswer: 2,
      specificExample: 1,
      ownership: 2,
      result: 1,
      clarity: 2,
    }))
    expect(reviewed.body).toMatchObject({
      confidence: 2,
      directAnswer: 2,
      specificExample: 1,
      ownership: 2,
      result: 1,
      clarity: 2,
    })

    const updatedReadiness = await request(`/api/interviews/${createdInterview.body.id}/readiness`)
    expect(updatedReadiness.body.quality).toMatchObject({ reviewedCount: 1, averageScore: 8, answerQualityPercentage: 80 })
    expect(updatedReadiness.body.readiness.readinessPercentage).toBe(50)
  })

  it('rejects invalid readiness updates and unknown resources', async () => {
    const invalidMilestone = await request('/api/interviews/999/readiness')
    expect(invalidMilestone.response.status).toBe(404)

    const invalidQuality = await request('/api/practice-attempts/999/quality', json('PATCH', {
      directAnswer: 3,
      specificExample: 1,
      ownership: 1,
      result: 1,
      clarity: 1,
    }))
    expect(invalidQuality.response.status).toBe(400)
    expect(invalidQuality.body).toEqual({ error: 'directAnswer must be an integer from 0 to 2' })
  })

  it('reuses companies, separates roles, and exposes editable research workspaces', async () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const first = await request('/api/interviews', json('POST', {
      ...interview,
      company: 'Figma',
      role: 'Operations Intern',
      dateTime: future,
    }))
    const second = await request('/api/interviews', json('POST', {
      ...interview,
      company: ' figma ',
      role: 'Data Analyst',
      dateTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    }))
    expect(first.response.status).toBe(201)
    expect(second.response.status).toBe(201)

    const companies = await request('/api/companies')
    expect(companies.body.filter((company) => company.displayName.toLowerCase() === 'figma')).toHaveLength(1)
    const company = companies.body.find((item) => item.displayName.toLowerCase() === 'figma')
    expect(company.roleCount).toBe(2)
    expect(company.complete).toBe(false)

    const workspace = await request(`/api/companies/${company.id}`)
    expect(workspace.body.roles.map((role) => role.roleName).sort()).toEqual(['Data Analyst', 'Operations Intern'])
    const operations = workspace.body.roles.find((role) => role.roleName === 'Operations Intern')
    const incompleteDashboard = await request('/api/dashboard')
    expect(incompleteDashboard.body.researchReminder).toMatchObject({ companyId: company.id })
    expect(incompleteDashboard.body.researchReminder.missing).toContain('role requirements')
    const updatedCompany = await request(`/api/companies/${company.id}`, json('PUT', {
      facts: 'Design and collaboration software company.',
      talkingPoints: 'Connect product design to operational scale.',
      questionsToAsk: 'How does this team measure impact?',
    }))
    expect(updatedCompany.body.facts).toContain('collaboration')

    const updatedRole = await request(`/api/companies/${company.id}/roles/${operations.id}`, json('PUT', {
      requirements: 'Coordinate cross-functional operations and analyze process data.',
      talkingPoints: 'Discuss structured problem solving and team communication.',
      questionsToAsk: 'What would success look like in the first 90 days?',
    }))
    expect(updatedRole.body.requirements).toContain('process data')

    const dashboard = await request('/api/dashboard')
    expect(dashboard.body.researchReminder).toBeNull()
  })

  it('keeps company research after an interview is deleted', async () => {
    const created = await request('/api/interviews', json('POST', {
      ...interview,
      company: 'Research Retained Co',
      role: 'Research Intern',
      dateTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    }))
    const companies = await request('/api/companies')
    const company = companies.body.find((item) => item.displayName === 'Research Retained Co')
    await request(`/api/companies/${company.id}`, json('PUT', {
      facts: 'Important facts', talkingPoints: '', questionsToAsk: '',
    }))
    const removed = await request(`/api/interviews/${created.body.id}`, { method: 'DELETE' })
    expect(removed.response.status).toBe(204)
    const workspace = await request(`/api/companies/${company.id}`)
    expect(workspace.body.company.facts).toBe('Important facts')
    expect(workspace.body.interviews).toEqual([])
  })
})
