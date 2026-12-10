import { resolve } from 'node:path'

export function runtimeConfig(env = process.env, { projectRoot = process.cwd() } = {}) {
  const production = env.NODE_ENV === 'production'
  const databasePath = env.DATABASE_PATH || resolve(projectRoot, 'data/interview-prep.db')
  const appPassword = env.APP_PASSWORD || ''

  if (production && !env.DATABASE_PATH) throw new Error('DATABASE_PATH is required in production')
  if (production && !appPassword) throw new Error('APP_PASSWORD is required in production')

  return {
    host: env.HOST || (production ? '0.0.0.0' : '127.0.0.1'),
    port: Number(env.PORT) || 3001,
    databasePath,
    frontendPath: resolve(projectRoot, 'dist'),
    appPassword,
  }
}
