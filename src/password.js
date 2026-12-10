const passwordKey = 'interview-prep-password'

function defaultStorage() {
  return globalThis.sessionStorage
}

export function readPassword(storage = defaultStorage()) {
  return storage?.getItem(passwordKey) ?? ''
}

export function savePassword(password, storage = defaultStorage()) {
  storage?.setItem(passwordKey, password)
}

export function clearPassword(storage = defaultStorage()) {
  storage?.removeItem(passwordKey)
}
