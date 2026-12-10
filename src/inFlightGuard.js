export function createInFlightGuard() {
  let inFlight = false

  return {
    async run(operation) {
      if (inFlight) return false
      inFlight = true
      try {
        await operation()
        return true
      } finally {
        inFlight = false
      }
    },
  }
}
