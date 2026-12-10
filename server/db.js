import Database from 'better-sqlite3'

export const QUESTION_CATEGORIES = [
  'behavioral',
  'supply-chain/operations',
  'technical/analytics',
  'company-specific',
]

const STARTER_QUESTIONS = [
  {
    prompt: 'Tell me about a time you solved a difficult problem with a team.',
    category: 'behavioral',
  },
  {
    prompt: 'What is a professional strength you would bring to this role?',
    category: 'behavioral',
  },
  {
    prompt: 'How would you identify and address a bottleneck in an operation?',
    category: 'supply-chain/operations',
  },
  {
    prompt: 'Describe how you would improve an inventory or logistics process.',
    category: 'supply-chain/operations',
  },
  {
    prompt: 'How would you use data to investigate a change in performance?',
    category: 'technical/analytics',
  },
  {
    prompt: 'Explain a spreadsheet, SQL query, or analysis you have used to make a decision.',
    category: 'technical/analytics',
  },
  {
    prompt: 'Why do you want to work for this company?',
    category: 'company-specific',
  },
  {
    prompt: 'What do you know about this company\'s products, customers, or industry?',
    category: 'company-specific',
  },
]

const interviewColumns = `
  id, company, role, interview_type AS interviewType, date_time AS dateTime,
  job_description AS jobDescription, notes, created_at AS createdAt,
  updated_at AS updatedAt
`

const questionColumns = `
  id, prompt, category, source, created_at AS createdAt, updated_at AS updatedAt
`

const attemptColumns = `
  id, interview_id AS interviewId, question_id AS questionId, answer,
  confidence, created_at AS createdAt
`

export function createDatabase(filename) {
  const db = new Database(filename)
  db.pragma('foreign_keys = ON')
  db.exec(`
    CREATE TABLE IF NOT EXISTS interviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      interview_type TEXT NOT NULL,
      date_time TEXT NOT NULL,
      job_description TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prompt TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('starter', 'custom')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS practice_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      answer TEXT NOT NULL,
      confidence INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 5),
      created_at TEXT NOT NULL
    );
  `)

  const timestamp = new Date().toISOString()
  const seed = db.prepare(`
    INSERT OR IGNORE INTO questions
      (prompt, category, source, created_at, updated_at)
    VALUES (?, ?, 'starter', ?, ?)
  `)
  const seedQuestions = db.transaction(() => {
    for (const question of STARTER_QUESTIONS) {
      seed.run(question.prompt, question.category, timestamp, timestamp)
    }
  })
  seedQuestions()

  return { db, close: () => db.close() }
}

export function listInterviews(db) {
  return db.prepare(`SELECT ${interviewColumns} FROM interviews ORDER BY date_time, id`).all()
}

export function getInterview(db, id) {
  return db.prepare(`SELECT ${interviewColumns} FROM interviews WHERE id = ?`).get(id)
}

export function createInterview(db, interview) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    INSERT INTO interviews
      (company, role, interview_type, date_time, job_description, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    interview.company,
    interview.role,
    interview.interviewType,
    interview.dateTime,
    interview.jobDescription ?? '',
    interview.notes ?? '',
    timestamp,
    timestamp,
  )
  return getInterview(db, result.lastInsertRowid)
}

export function updateInterview(db, id, interview) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    UPDATE interviews
    SET company = ?, role = ?, interview_type = ?, date_time = ?,
      job_description = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    interview.company,
    interview.role,
    interview.interviewType,
    interview.dateTime,
    interview.jobDescription ?? '',
    interview.notes ?? '',
    timestamp,
    id,
  )
  return result.changes ? getInterview(db, id) : undefined
}

export function deleteInterview(db, id) {
  return db.prepare('DELETE FROM interviews WHERE id = ?').run(id).changes > 0
}

export function listQuestions(db) {
  return db.prepare(`SELECT ${questionColumns} FROM questions ORDER BY category, id`).all()
}

export function getQuestion(db, id) {
  return db.prepare(`SELECT ${questionColumns} FROM questions WHERE id = ?`).get(id)
}

export function getQuestionByPrompt(db, prompt) {
  return db.prepare(`SELECT ${questionColumns} FROM questions WHERE prompt = ?`).get(prompt)
}

export function createQuestion(db, question) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    INSERT INTO questions (prompt, category, source, created_at, updated_at)
    VALUES (?, ?, 'custom', ?, ?)
  `).run(question.prompt, question.category, timestamp, timestamp)
  return getQuestion(db, result.lastInsertRowid)
}

export function updateQuestion(db, id, question) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    UPDATE questions
    SET prompt = ?, category = ?, updated_at = ?
    WHERE id = ? AND source = 'custom'
  `).run(question.prompt, question.category, timestamp, id)
  return result.changes ? getQuestion(db, id) : undefined
}

export function deleteQuestion(db, id) {
  return db.prepare("DELETE FROM questions WHERE id = ? AND source = 'custom'").run(id).changes > 0
}

export function createPracticeAttempt(db, attempt) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    INSERT INTO practice_attempts
      (interview_id, question_id, answer, confidence, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(attempt.interviewId, attempt.questionId, attempt.answer, attempt.confidence, timestamp)
  return getPracticeAttempt(db, result.lastInsertRowid)
}

export function listPracticeAttempts(db, filters = {}) {
  const conditions = []
  const values = []
  if (filters.interviewId !== undefined) {
    conditions.push('interview_id = ?')
    values.push(filters.interviewId)
  }
  if (filters.questionId !== undefined) {
    conditions.push('question_id = ?')
    values.push(filters.questionId)
  }
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''
  return db.prepare(`
    SELECT ${attemptColumns} FROM practice_attempts${where} ORDER BY created_at DESC, id DESC
  `).all(...values)
}

export function getPracticeAttempt(db, id) {
  return db.prepare(`SELECT ${attemptColumns} FROM practice_attempts WHERE id = ?`).get(id)
}

export function getInterviewWithPractice(db, id) {
  const interview = getInterview(db, id)
  if (!interview) return undefined
  return {
    ...interview,
    attempts: listPracticeAttempts(db, { interviewId: id }),
  }
}
