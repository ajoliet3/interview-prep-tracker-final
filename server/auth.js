export function requireAppPassword(expectedPassword) {
  return (request, _response, next) => {
    if (!expectedPassword) return next()
    const suppliedPassword = request.get('x-app-password')
    if (!suppliedPassword) {
      const error = new Error('Password required')
      error.status = 401
      return next(error)
    }
    if (suppliedPassword !== expectedPassword) {
      const error = new Error('Incorrect password')
      error.status = 401
      return next(error)
    }
    return next()
  }
}
