import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { createDatabase } from '../server/db.js'

let database
let server
let baseUrl

beforeEach(async () => {
  database = createDatabase(':memory:')
  server = createApp({ db: database.db, appPassword: 'correct-horse' }).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve))
  database.close()
})

describe('shared-password protection', () => {
  it('keeps health public and protects data routes', async () => {
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200)
    expect((await fetch(`${baseUrl}/api/interviews`)).status).toBe(401)
    expect((await fetch(`${baseUrl}/api/interviews`, { headers: { 'x-app-password': 'wrong' } })).status).toBe(401)
  })

  it('accepts the configured password', async () => {
    const response = await fetch(`${baseUrl}/api/auth-check`, { headers: { 'x-app-password': 'correct-horse' } })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ authenticated: true })
  })
})
