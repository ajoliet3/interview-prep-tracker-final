import { describe, expect, it } from 'vitest'
import { runtimeConfig } from '../server/config.js'

describe('runtime configuration', () => {
  it('requires persistent production settings', () => {
    expect(() => runtimeConfig({ NODE_ENV: 'production', PORT: '10000' }))
      .toThrow('DATABASE_PATH is required in production')
    expect(() => runtimeConfig({
      NODE_ENV: 'production', PORT: '10000', DATABASE_PATH: '/var/data/interview-prep.db',
    })).toThrow('APP_PASSWORD is required in production')
  })

  it('uses public networking and configured production values', () => {
    expect(runtimeConfig({
      NODE_ENV: 'production', PORT: '10000', DATABASE_PATH: '/var/data/interview-prep.db', APP_PASSWORD: 'secret',
    })).toMatchObject({ host: '0.0.0.0', port: 10000, databasePath: '/var/data/interview-prep.db', appPassword: 'secret' })
  })

  it('retains safe local defaults', () => {
    expect(runtimeConfig({}, { projectRoot: '/project' })).toMatchObject({
      host: '127.0.0.1', port: 3001, databasePath: '/project/data/interview-prep.db',
      frontendPath: '/project/dist', appPassword: '',
    })
  })
})
