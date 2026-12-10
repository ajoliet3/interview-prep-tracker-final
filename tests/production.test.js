import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { createDatabase } from '../server/db.js'

const directories = []

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

describe('production frontend serving', () => {
  it('serves assets and the SPA fallback', async () => {
    const frontendPath = await mkdtemp(join(tmpdir(), 'interview-prep-dist-'))
    directories.push(frontendPath)
    await writeFile(join(frontendPath, 'index.html'), '<main>production app</main>')
    await writeFile(join(frontendPath, 'asset.txt'), 'built asset')
    const database = createDatabase(':memory:')
    const server = createApp({ db: database.db, frontendPath }).listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const baseUrl = `http://127.0.0.1:${server.address().port}`
    expect(await (await fetch(`${baseUrl}/asset.txt`)).text()).toBe('built asset')
    expect(await (await fetch(`${baseUrl}/interviews`)).text()).toContain('production app')
    await new Promise((resolve) => server.close(resolve))
    database.close()
  })
})
