import { describe, expect, it, vi } from 'vitest'
import { createApp } from '../server/app.js'
import { startServer } from '../server/index.js'

describe('scaffold server', () => {
  it('exposes a health route through the app factory', () => {
    const app = createApp()
    const healthLayer = app.router.stack.find((layer) => layer.route?.path === '/api/health')
    const response = { json: vi.fn() }

    healthLayer.route.stack[0].handle({}, response)

    expect(response.json).toHaveBeenCalledWith({ status: 'ok' })
  })

  it('exports a runnable server factory', () => {
    expect(startServer).toBeTypeOf('function')
  })

  it('binds the runnable server to IPv4 loopback', async () => {
    const server = startServer({ port: 0, databasePath: ':memory:' })
    await new Promise((resolve) => server.once('listening', resolve))

    expect(server.address()).toMatchObject({ address: '127.0.0.1' })

    await new Promise((resolve) => server.close(resolve))
  })
})
