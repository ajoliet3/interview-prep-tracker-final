import { describe, expect, it } from 'vitest'
import { createInFlightGuard } from '../src/inFlightGuard.js'

describe('in-flight guard', () => {
  it('runs only one concurrent operation and allows a later retry', async () => {
    const guard = createInFlightGuard()
    let operationCalls = 0
    let releaseOperation
    const operation = new Promise((resolve) => {
      releaseOperation = resolve
    })

    const first = guard.run(async () => {
      operationCalls += 1
      await operation
    })
    const second = guard.run(async () => {
      operationCalls += 1
    })

    expect(await second).toBe(false)
    expect(operationCalls).toBe(1)

    releaseOperation()
    expect(await first).toBe(true)
    expect(await guard.run(async () => {
      operationCalls += 1
    })).toBe(true)
    expect(operationCalls).toBe(2)
  })
})
