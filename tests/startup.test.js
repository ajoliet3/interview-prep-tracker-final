import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDatabase, listInterviews } from '../server/db.js'
import { startServer } from '../server/index.js'

const temporaryDirectories = []

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })))
})

describe('production server startup', () => {
  it('uses its configured file-backed database for API reads and writes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'interview-prep-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'interviews.db')
    const seededDatabase = createDatabase(databasePath)
    seededDatabase.db.prepare(`
      INSERT INTO interviews
        (company, role, interview_type, date_time, job_description, notes, created_at, updated_at)
      VALUES ('Seeded Co', 'Analyst', 'behavioral', '2026-10-01T09:00:00.000Z', '', '', '2026-09-29T00:00:00.000Z', '2026-09-29T00:00:00.000Z')
    `).run()
    seededDatabase.close()

    const server = startServer({ port: 0, databasePath })
    await new Promise((resolve) => server.once('listening', resolve))
    const baseUrl = `http://127.0.0.1:${server.address().port}`

    const seededResponse = await fetch(`${baseUrl}/api/interviews`)
    expect(await seededResponse.json()).toEqual([
      expect.objectContaining({ company: 'Seeded Co', role: 'Analyst' }),
    ])

    const createdResponse = await fetch(`${baseUrl}/api/interviews`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        company: 'API Co',
        role: 'Operations Intern',
        interviewType: 'technical',
        dateTime: '2026-10-15T09:00:00.000Z',
      }),
    })
    expect(createdResponse.status).toBe(201)

    await new Promise((resolve) => server.close(resolve))
    const reopenedDatabase = createDatabase(databasePath)
    expect(listInterviews(reopenedDatabase.db)).toEqual(expect.arrayContaining([
      expect.objectContaining({ company: 'API Co', role: 'Operations Intern' }),
    ]))
    reopenedDatabase.close()
  })
})
