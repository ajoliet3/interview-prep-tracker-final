import { readPassword } from './password.js'

async function request(path, options = {}) {
  const headers = new Headers(options.headers)
  const password = readPassword()
  if (password) headers.set('x-app-password', password)
  const response = await fetch(path, { ...options, headers })
  const text = await response.text()
  const body = text ? JSON.parse(text) : undefined

  if (!response.ok) {
    throw new Error(body?.error || `Request failed with status ${response.status}`)
  }

  return body
}

function jsonRequest(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export { request }

export function checkPassword(password) {
  return request('/api/auth-check', { headers: { 'x-app-password': password } })
}

export function getDashboard() {
  return request('/api/dashboard')
}

export function listInterviews() {
  return request('/api/interviews')
}

export function getInterview(id) {
  return request(`/api/interviews/${id}`)
}

export function getInterviewReadiness(id) {
  return request(`/api/interviews/${id}/readiness`)
}

export function listCompanies() {
  return request('/api/companies')
}

export function getCompanyWorkspace(id) {
  return request(`/api/companies/${id}`)
}

export function updateCompanyResearch(id, values) {
  return request(`/api/companies/${id}`, jsonRequest('PUT', values))
}

export function updateRoleResearch(companyId, roleId, values) {
  return request(`/api/companies/${companyId}/roles/${roleId}`, jsonRequest('PUT', values))
}

export function updateMilestone(interviewId, milestoneId, completed) {
  return request(`/api/interviews/${interviewId}/milestones/${milestoneId}`, jsonRequest('PATCH', { completed }))
}

export function createInterview(interview) {
  return request('/api/interviews', jsonRequest('POST', interview))
}

export function updateInterview(id, interview) {
  return request(`/api/interviews/${id}`, jsonRequest('PUT', interview))
}

export function deleteInterview(id) {
  return request(`/api/interviews/${id}`, { method: 'DELETE' })
}

export function listQuestions() {
  return request('/api/questions')
}

export function getQuestion(id) {
  return request(`/api/questions/${id}`)
}

export function createQuestion(question) {
  return request('/api/questions', jsonRequest('POST', question))
}

export function updateQuestion(id, question) {
  return request(`/api/questions/${id}`, jsonRequest('PUT', question))
}

export function deleteQuestion(id) {
  return request(`/api/questions/${id}`, { method: 'DELETE' })
}

export function getRecommendations(interviewId) {
  return request(`/api/interviews/${interviewId}/recommendations`)
}

export function listPracticeAttempts(filters = {}) {
  const parameters = new URLSearchParams()
  if (filters.interviewId !== undefined) parameters.set('interviewId', filters.interviewId)
  if (filters.questionId !== undefined) parameters.set('questionId', filters.questionId)
  const query = parameters.size ? `?${parameters}` : ''
  return request(`/api/practice-attempts${query}`)
}

export function getPracticeAttempt(id) {
  return request(`/api/practice-attempts/${id}`)
}

export function updatePracticeQuality(id, quality) {
  return request(`/api/practice-attempts/${id}/quality`, jsonRequest('PATCH', quality))
}

export function createPracticeAttempt(attempt) {
  return request('/api/practice-attempts', jsonRequest('POST', attempt))
}
