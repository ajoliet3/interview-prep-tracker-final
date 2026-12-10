import { describe, expect, it } from 'vitest'
import { clearPassword, readPassword, savePassword } from './password.js'

function memoryStorage() {
  const values = new Map()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }
}

describe('browser-session password', () => {
  it('stores and clears the password', () => {
    const storage = memoryStorage()
    expect(readPassword(storage)).toBe('')
    savePassword('class-secret', storage)
    expect(readPassword(storage)).toBe('class-secret')
    clearPassword(storage)
    expect(readPassword(storage)).toBe('')
  })
})
