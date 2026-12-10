import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createApp } from './app.js'
import { runtimeConfig } from './config.js'
import { createDatabase } from './db.js'

export function startServer({
  port = 3001,
  host = '127.0.0.1',
  databasePath,
  frontendPath,
  appPassword = '',
} = {}) {
  if (!databasePath) throw new Error('databasePath is required')
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true })
  const database = createDatabase(databasePath)
  const app = createApp({ db: database.db, frontendPath, appPassword })
  const server = app.listen(port, host, () => {
    console.log(`Interview Prep Tracker server listening on port ${server.address().port}`)
  })
  server.once('close', () => database.close())

  return server
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const server = startServer(runtimeConfig())
  const shutdown = () => server.close(() => process.exit(0))
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}
