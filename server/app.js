import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { requireAppPassword } from './auth.js'
import { buildDashboard, recommendQuestions } from './recommendations.js'
import {
  createInterview,
  createPracticeAttempt,
  createQuestion,
  deleteInterview,
  deleteQuestion,
  getInterview,
  getCompany,
  getCompanyWorkspace,
  getPracticeAttempt,
  getQuestion,
  getQuestionByPrompt,
  listInterviewMilestones,
  listCompanies,
  listInterviews,
  listPracticeAttempts,
  listQuestions,
  setInterviewMilestone,
  updateInterview,
  updateCompanyResearch,
  updatePracticeQuality,
  updateRoleResearch,
  updateQuestion,
  QUESTION_CATEGORIES,
} from './db.js'
import { calculateAnswerQuality, calculateReadiness } from './readiness.js'
import { researchCompletion } from './research.js'

const supportedQuestionCategories = new Set(QUESTION_CATEGORIES)

function apiError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function requiredString(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw apiError(400, `${field} is required`)
  }
  return value.trim()
}

function optionalString(value, field) {
  if (value === undefined) return ''
  if (typeof value !== 'string') throw apiError(400, `${field} must be a string`)
  return value
}

function validDateTime(value) {
  const dateTime = requiredString(value, 'dateTime')
  const match = dateTime.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/)
  if (!match) throw apiError(400, 'dateTime must be a valid date and time')

  const [, year, month, day, hour, minute, second = '0'] = match
  const values = [Number(year), Number(month), Number(day), Number(hour), Number(minute), Number(second)]
  const [numericYear, numericMonth, numericDay, numericHour, numericMinute, numericSecond] = values
  const daysInMonth = new Date(Date.UTC(numericYear, numericMonth, 0)).getUTCDate()
  if (
    numericMonth < 1 || numericMonth > 12 || numericDay < 1 || numericDay > daysInMonth
    || numericHour > 23 || numericMinute > 59 || numericSecond > 59
    || Number.isNaN(new Date(dateTime).getTime())
  ) {
    throw apiError(400, 'dateTime must be a valid date and time')
  }
  return dateTime
}

function resourceId(value, name) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) {
    throw apiError(400, `${name} ID must be a positive integer`)
  }
  return id
}

function interviewInput(body = {}) {
  return {
    company: requiredString(body.company, 'company'),
    role: requiredString(body.role, 'role'),
    interviewType: requiredString(body.interviewType, 'interviewType'),
    dateTime: validDateTime(body.dateTime),
    jobDescription: optionalString(body.jobDescription, 'jobDescription'),
    notes: optionalString(body.notes, 'notes'),
  }
}

function questionInput(body = {}) {
  const category = requiredString(body.category, 'category')
  if (!supportedQuestionCategories.has(category)) {
    throw apiError(400, 'category is not supported')
  }
  return {
    prompt: requiredString(body.prompt, 'prompt'),
    category,
    exampleAnswer: optionalString(body.exampleAnswer, 'exampleAnswer'),
  }
}

function attemptInput(body = {}) {
  const interviewId = resourceId(body.interviewId, 'Interview')
  const questionId = resourceId(body.questionId, 'Question')
  if (!Number.isInteger(body.confidence) || body.confidence < 1 || body.confidence > 5) {
    throw apiError(400, 'confidence must be an integer from 1 to 5')
  }
  return {
    interviewId,
    questionId,
    answer: requiredString(body.answer, 'answer'),
    confidence: body.confidence,
  }
}

function milestoneInput(body = {}) {
  if (typeof body.completed !== 'boolean') throw apiError(400, 'completed must be a boolean')
  return { completed: body.completed }
}

function qualityInput(body = {}) {
  const fields = ['directAnswer', 'specificExample', 'ownership', 'result', 'clarity']
  const quality = {}
  for (const field of fields) {
    if (!Number.isInteger(body[field]) || body[field] < 0 || body[field] > 2) {
      throw apiError(400, `${field} must be an integer from 0 to 2`)
    }
    quality[field] = body[field]
  }
  return quality
}

function researchInput(body = {}, fields) {
  const values = {}
  for (const field of fields) {
    if (typeof body[field] !== 'string') throw apiError(400, `${field} must be a string`)
    values[field] = body[field]
  }
  return values
}

function rejectDuplicateQuestionPrompt(db, prompt, questionId) {
  const matchingQuestion = getQuestionByPrompt(db, prompt)
  if (matchingQuestion && matchingQuestion.id !== questionId) {
    throw apiError(409, 'A question with this prompt already exists')
  }
}

/**
 * The application factory is the stable boundary between the runnable server
 * and the API/database work added in later tasks.
 */
export function createApp(databaseOrOptions = {}) {
  const options = databaseOrOptions?.db ? databaseOrOptions : { db: databaseOrOptions }
  const { db, frontendPath, appPassword = '' } = options
  const app = express()

  app.use(express.json())
  app.locals.db = db
  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.use('/api', requireAppPassword(appPassword))
  app.get('/api/auth-check', (_request, response) => {
    response.json({ authenticated: true })
  })

  app.get('/api/interviews', (_request, response) => {
    response.json(listInterviews(db))
  })

  app.get('/api/dashboard', (_request, response) => {
    const dashboard = buildDashboard({
      interviews: listInterviews(db),
      questions: listQuestions(db),
      attempts: listPracticeAttempts(db),
    })
    const nextInterview = dashboard.upcomingInterviews[0]
    if (!nextInterview?.companyId || !nextInterview.roleResearchId) {
      dashboard.researchReminder = null
    } else {
      const workspace = getCompanyWorkspace(db, nextInterview.companyId)
      const role = workspace?.roles.find((item) => item.id === nextInterview.roleResearchId)
      const completion = researchCompletion(workspace?.company, role)
      dashboard.researchReminder = completion.companyComplete && completion.roleComplete
        ? null
        : {
            companyId: nextInterview.companyId,
            roleId: nextInterview.roleResearchId,
            companyName: workspace.company.displayName,
            roleName: role.roleName,
            missing: completion.missing,
          }
    }
    response.json(dashboard)
  })

  app.post('/api/interviews', (request, response) => {
    response.status(201).json(createInterview(db, interviewInput(request.body)))
  })

  app.get('/api/interviews/:id/recommendations', (request, response) => {
    const id = resourceId(request.params.id, 'Interview')
    const interview = getInterview(db, id)
    if (!interview) throw apiError(404, 'Interview not found')
    response.json({
      interviewId: id,
      recommendations: recommendQuestions({
        interview,
        questions: listQuestions(db),
        attempts: listPracticeAttempts(db),
      }),
    })
  })

  app.get('/api/interviews/:id/readiness', (request, response) => {
    const id = resourceId(request.params.id, 'Interview')
    const interview = getInterview(db, id)
    if (!interview) throw apiError(404, 'Interview not found')
    const milestones = listInterviewMilestones(db, id)
    const quality = calculateAnswerQuality(listPracticeAttempts(db, { interviewId: id }))
    response.json({
      interview,
      milestones,
      quality: {
        ...quality,
        answerQualityPercentage: quality.percentage,
      },
      readiness: calculateReadiness(milestones, quality),
    })
  })

  app.patch('/api/interviews/:interviewId/milestones/:milestoneId', (request, response) => {
    const interviewId = resourceId(request.params.interviewId, 'Interview')
    const milestoneId = resourceId(request.params.milestoneId, 'Milestone')
    if (!getInterview(db, interviewId)) throw apiError(404, 'Interview not found')
    const milestone = setInterviewMilestone(db, interviewId, milestoneId, milestoneInput(request.body).completed)
    if (!milestone) throw apiError(404, 'Milestone not found')
    response.json(milestone)
  })

  app.get('/api/interviews/:id', (request, response) => {
    const interview = getInterview(db, resourceId(request.params.id, 'Interview'))
    if (!interview) throw apiError(404, 'Interview not found')
    response.json(interview)
  })

  app.put('/api/interviews/:id', (request, response) => {
    const id = resourceId(request.params.id, 'Interview')
    const interview = updateInterview(db, id, interviewInput(request.body))
    if (!interview) throw apiError(404, 'Interview not found')
    response.json(interview)
  })

  app.delete('/api/interviews/:id', (request, response) => {
    if (!deleteInterview(db, resourceId(request.params.id, 'Interview'))) {
      throw apiError(404, 'Interview not found')
    }
    response.status(204).end()
  })

  app.get('/api/questions', (_request, response) => {
    response.json(listQuestions(db))
  })

  app.post('/api/questions', (request, response) => {
    const question = questionInput(request.body)
    rejectDuplicateQuestionPrompt(db, question.prompt)
    response.status(201).json(createQuestion(db, question))
  })

  app.get('/api/questions/:id', (request, response) => {
    const question = getQuestion(db, resourceId(request.params.id, 'Question'))
    if (!question) throw apiError(404, 'Question not found')
    response.json(question)
  })

  app.put('/api/questions/:id', (request, response) => {
    const id = resourceId(request.params.id, 'Question')
    const existing = getQuestion(db, id)
    if (!existing) throw apiError(404, 'Question not found')
    if (existing.source === 'starter') throw apiError(400, 'Starter questions cannot be edited')
    const question = questionInput(request.body)
    rejectDuplicateQuestionPrompt(db, question.prompt, id)
    response.json(updateQuestion(db, id, question))
  })

  app.delete('/api/questions/:id', (request, response) => {
    const id = resourceId(request.params.id, 'Question')
    const existing = getQuestion(db, id)
    if (!existing) throw apiError(404, 'Question not found')
    if (existing.source === 'starter') throw apiError(400, 'Starter questions cannot be deleted')
    deleteQuestion(db, id)
    response.status(204).end()
  })

  app.get('/api/practice-attempts', (request, response) => {
    const filters = {}
    if (request.query.interviewId !== undefined) {
      filters.interviewId = resourceId(request.query.interviewId, 'Interview')
    }
    if (request.query.questionId !== undefined) {
      filters.questionId = resourceId(request.query.questionId, 'Question')
    }
    response.json(listPracticeAttempts(db, filters))
  })

  app.post('/api/practice-attempts', (request, response) => {
    const attempt = attemptInput(request.body)
    if (!getInterview(db, attempt.interviewId)) throw apiError(404, 'Interview not found')
    if (!getQuestion(db, attempt.questionId)) throw apiError(404, 'Question not found')
    response.status(201).json(createPracticeAttempt(db, attempt))
  })

  app.get('/api/practice-attempts/:id', (request, response) => {
    const attempt = getPracticeAttempt(db, resourceId(request.params.id, 'Practice attempt'))
    if (!attempt) throw apiError(404, 'Practice attempt not found')
    response.json(attempt)
  })

  app.patch('/api/practice-attempts/:id/quality', (request, response) => {
    const id = resourceId(request.params.id, 'Practice attempt')
    const quality = qualityInput(request.body)
    if (!getPracticeAttempt(db, id)) throw apiError(404, 'Practice attempt not found')
    const updated = updatePracticeQuality(db, id, quality)
    response.json(updated)
  })

  app.get('/api/companies', (_request, response) => {
    const summaries = listCompanies(db).map((company) => {
      const workspace = getCompanyWorkspace(db, company.id)
      const completion = researchCompletion(company, workspace.roles[0])
      return {
        ...company,
        roleCount: workspace.roles.length,
        complete: workspace.roles.length > 0 && workspace.roles.every((role) => (
          researchCompletion(company, role).companyComplete && researchCompletion(company, role).roleComplete
        )),
        missing: completion.missing,
      }
    })
    response.json(summaries)
  })

  app.get('/api/companies/:id', (request, response) => {
    const workspace = getCompanyWorkspace(db, resourceId(request.params.id, 'Company'))
    if (!workspace) throw apiError(404, 'Company not found')
    response.json(workspace)
  })

  app.put('/api/companies/:id', (request, response) => {
    const id = resourceId(request.params.id, 'Company')
    const values = researchInput(request.body, ['facts', 'talkingPoints', 'questionsToAsk'])
    const updated = updateCompanyResearch(db, id, values)
    if (!updated) throw apiError(404, 'Company not found')
    response.json(updated)
  })

  app.put('/api/companies/:companyId/roles/:roleId', (request, response) => {
    const companyId = resourceId(request.params.companyId, 'Company')
    const roleId = resourceId(request.params.roleId, 'Role')
    const values = researchInput(request.body, ['requirements', 'talkingPoints', 'questionsToAsk'])
    const updated = updateRoleResearch(db, companyId, roleId, values)
    if (!updated) throw apiError(404, 'Role research not found')
    response.json(updated)
  })

  if (frontendPath && existsSync(frontendPath)) {
    app.use(express.static(frontendPath))
    app.use((request, response, next) => {
      if (request.method !== 'GET' || request.path.startsWith('/api/')) return next()
      return response.sendFile(join(frontendPath, 'index.html'))
    })
  }

  app.use((error, _request, response, _next) => {
    const isDuplicatePrompt = error.code === 'SQLITE_CONSTRAINT_UNIQUE'
      && error.message.includes('questions.prompt')
    const status = error.status ?? (isDuplicatePrompt ? 409 : 500)
    response.status(status).json({
      error: status === 500
        ? 'Internal server error'
        : isDuplicatePrompt ? 'A question with this prompt already exists' : error.message,
    })
  })

  return app
}
