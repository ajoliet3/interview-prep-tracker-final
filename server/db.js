import Database from 'better-sqlite3'
import { normalizeCompanyName, normalizeRoleName } from './research.js'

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
    exampleAnswer: 'In a student consulting project, our data sources disagreed. I organized a short check-in, traced the mismatch to different date filters, aligned the team on one definition, and rebuilt the analysis. We delivered the recommendation on time and the team used the shared definition for the final presentation.',
  },
  {
    prompt: 'What is a professional strength you would bring to this role?',
    category: 'behavioral',
    exampleAnswer: 'A strength I bring is turning an unclear task into an organized next step. In a group project, I translated a broad question into owners, deadlines, and a short list of decisions. That helped us finish the analysis early enough to review it instead of submitting the first draft.',
  },
  {
    prompt: 'How would you identify and address a bottleneck in an operation?',
    category: 'supply-chain/operations',
    exampleAnswer: 'I would map the process, measure time and queue size at each step, and compare the constraint with the demand arriving there. I would then test a focused change, such as balancing workload or removing an approval step, and compare throughput and wait time before and after the change.',
  },
  {
    prompt: 'Describe how you would improve an inventory or logistics process.',
    category: 'supply-chain/operations',
    exampleAnswer: 'I would start with service level, stockout, lead-time, and carrying-cost data to find where the process misses its goal. I would prioritize one high-impact cause, pilot a change such as better reorder points or exception alerts, and measure both customer impact and inventory cost before expanding it.',
  },
  {
    prompt: 'How would you use data to investigate a change in performance?',
    category: 'technical/analytics',
    exampleAnswer: 'I would first define the metric and comparison period, then break the change down by time, location, product, and process step. I would check data quality and look for a concentration of the change before testing a small number of explanations. I would finish by communicating the evidence, uncertainty, and recommended next check.',
  },
  {
    prompt: 'Explain a spreadsheet, SQL query, or analysis you have used to make a decision.',
    category: 'technical/analytics',
    exampleAnswer: 'I used a spreadsheet to compare demand patterns across products and weeks. I cleaned the dates, summarized demand by product, calculated a rolling average, and highlighted items with repeated shortages. The analysis helped the team focus its discussion on the products most likely to affect service levels.',
  },
  {
    prompt: 'Why do you want to work for this company?',
    category: 'company-specific',
    exampleAnswer: 'I am interested because the company combines practical operations work with data-informed decisions. I connected that to my experience organizing analysis for a team and to my interest in improving how work moves from a plan to a result. I would be excited to learn how this team measures that impact.',
  },
  {
    prompt: 'What do you know about this company\'s products, customers, or industry?',
    category: 'company-specific',
    exampleAnswer: 'I understand that the company serves customers who value reliable delivery and a consistent product experience. I noticed that its work depends on coordinating demand, capacity, and service decisions. That is why I would want to learn how this role contributes to those trade-offs.',
  },
]

const DEFAULT_MILESTONES = [
  'Research the company and industry',
  'Review the role and job description',
  'Prepare questions to ask',
  'Complete a practice session',
  'Review weak answers and retry them',
]

const interviewColumns = `
  id, company, role, interview_type AS interviewType, date_time AS dateTime,
  job_description AS jobDescription, notes, created_at AS createdAt,
  updated_at AS updatedAt, company_id AS companyId, role_research_id AS roleResearchId
`

const questionColumns = `
  id, prompt, category, source, example_answer AS exampleAnswer,
  created_at AS createdAt, updated_at AS updatedAt
`

const attemptColumns = `
  id, interview_id AS interviewId, question_id AS questionId, answer,
  confidence, direct_answer AS directAnswer, specific_example AS specificExample,
  ownership, result, clarity, created_at AS createdAt
`

const companyColumns = `
  id, display_name AS displayName, normalized_name AS normalizedName,
  facts, talking_points AS talkingPoints, questions_to_ask AS questionsToAsk,
  created_at AS createdAt, updated_at AS updatedAt
`

const roleResearchColumns = `
  id, company_id AS companyId, role_name AS roleName, normalized_name AS normalizedName,
  requirements, talking_points AS talkingPoints, questions_to_ask AS questionsToAsk,
  created_at AS createdAt, updated_at AS updatedAt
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
      example_answer TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS practice_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      answer TEXT NOT NULL,
      confidence INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 5),
      direct_answer INTEGER,
      specific_example INTEGER,
      ownership INTEGER,
      result INTEGER,
      clarity INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS interview_milestones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
      position INTEGER NOT NULL,
      UNIQUE (interview_id, position)
    );

    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      display_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      facts TEXT NOT NULL DEFAULT '',
      talking_points TEXT NOT NULL DEFAULT '',
      questions_to_ask TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS role_research (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      role_name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      requirements TEXT NOT NULL DEFAULT '',
      talking_points TEXT NOT NULL DEFAULT '',
      questions_to_ask TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (company_id, normalized_name)
    );
  `)

  const addColumnIfMissing = (table, column, definition) => {
    const columns = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((entry) => entry.name))
    if (!columns.has(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
  addColumnIfMissing('questions', 'example_answer', "TEXT NOT NULL DEFAULT ''")
  addColumnIfMissing('practice_attempts', 'direct_answer', 'INTEGER')
  addColumnIfMissing('practice_attempts', 'specific_example', 'INTEGER')
  addColumnIfMissing('practice_attempts', 'ownership', 'INTEGER')
  addColumnIfMissing('practice_attempts', 'result', 'INTEGER')
  addColumnIfMissing('practice_attempts', 'clarity', 'INTEGER')
  addColumnIfMissing('interviews', 'company_id', 'INTEGER REFERENCES companies(id)')
  addColumnIfMissing('interviews', 'role_research_id', 'INTEGER REFERENCES role_research(id)')

  const timestamp = new Date().toISOString()
  const seed = db.prepare(`
    INSERT OR IGNORE INTO questions
      (prompt, category, source, example_answer, created_at, updated_at)
    VALUES (?, ?, 'starter', ?, ?, ?)
  `)
  const updateStarter = db.prepare(`
    UPDATE questions SET example_answer = ?, updated_at = ?
    WHERE prompt = ? AND source = 'starter'
  `)
  const seedQuestions = db.transaction(() => {
    for (const question of STARTER_QUESTIONS) {
      seed.run(question.prompt, question.category, question.exampleAnswer, timestamp, timestamp)
      updateStarter.run(question.exampleAnswer, timestamp, question.prompt)
    }
  })
  seedQuestions()

  return { db, close: () => db.close() }
}

export function listInterviews(db) {
  const interviews = db.prepare(`SELECT id FROM interviews ORDER BY date_time, id`).all()
  interviews.forEach(({ id }) => ensureInterviewResearch(db, id))
  return db.prepare(`SELECT ${interviewColumns} FROM interviews ORDER BY date_time, id`).all()
}

export function getInterview(db, id) {
  ensureInterviewResearch(db, id)
  return db.prepare(`SELECT ${interviewColumns} FROM interviews WHERE id = ?`).get(id)
}

export function ensureCompanyResearch(db, companyName, roleName) {
  const timestamp = new Date().toISOString()
  const normalizedCompany = normalizeCompanyName(companyName)
  const normalizedRole = normalizeRoleName(roleName)
  let company = db.prepare('SELECT * FROM companies WHERE normalized_name = ?').get(normalizedCompany)
  if (!company) {
    const result = db.prepare(`
      INSERT INTO companies (display_name, normalized_name, created_at, updated_at)
      VALUES (?, ?, ?, ?)
    `).run(String(companyName).trim(), normalizedCompany, timestamp, timestamp)
    company = db.prepare('SELECT * FROM companies WHERE id = ?').get(result.lastInsertRowid)
  }
  let role = db.prepare(`
    SELECT * FROM role_research WHERE company_id = ? AND normalized_name = ?
  `).get(company.id, normalizedRole)
  if (!role) {
    const result = db.prepare(`
      INSERT INTO role_research (company_id, role_name, normalized_name, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(company.id, String(roleName).trim(), normalizedRole, timestamp, timestamp)
    role = db.prepare('SELECT * FROM role_research WHERE id = ?').get(result.lastInsertRowid)
  }
  return {
    company: db.prepare(`SELECT ${companyColumns} FROM companies WHERE id = ?`).get(company.id),
    role: db.prepare(`SELECT ${roleResearchColumns} FROM role_research WHERE id = ?`).get(role.id),
  }
}

export function ensureInterviewResearch(db, interviewId) {
  const interview = db.prepare('SELECT id, company, role, company_id AS companyId, role_research_id AS roleResearchId FROM interviews WHERE id = ?').get(interviewId)
  if (!interview) return undefined
  if (interview.companyId && interview.roleResearchId) return interview
  const { company, role } = ensureCompanyResearch(db, interview.company, interview.role)
  db.prepare('UPDATE interviews SET company_id = ?, role_research_id = ? WHERE id = ?')
    .run(company.id, role.id, interview.id)
  return { ...interview, companyId: company.id, roleResearchId: role.id }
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
  const associations = ensureCompanyResearch(db, interview.company, interview.role)
  db.prepare('UPDATE interviews SET company_id = ?, role_research_id = ? WHERE id = ?')
    .run(associations.company.id, associations.role.id, result.lastInsertRowId)
  const milestones = db.prepare(`
    INSERT INTO interview_milestones (interview_id, title, position)
    VALUES (?, ?, ?)
  `)
  DEFAULT_MILESTONES.forEach((title, position) => milestones.run(result.lastInsertRowid, title, position))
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
  if (result.changes) {
    const associations = ensureCompanyResearch(db, interview.company, interview.role)
    db.prepare('UPDATE interviews SET company_id = ?, role_research_id = ? WHERE id = ?')
      .run(associations.company.id, associations.role.id, id)
  }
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
    INSERT INTO questions (prompt, category, source, example_answer, created_at, updated_at)
    VALUES (?, ?, 'custom', ?, ?, ?)
  `).run(question.prompt, question.category, question.exampleAnswer ?? '', timestamp, timestamp)
  return getQuestion(db, result.lastInsertRowid)
}

export function updateQuestion(db, id, question) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    UPDATE questions
    SET prompt = ?, category = ?, example_answer = ?, updated_at = ?
    WHERE id = ? AND source = 'custom'
  `).run(question.prompt, question.category, question.exampleAnswer ?? '', timestamp, id)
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

export function updatePracticeQuality(db, id, quality) {
  const result = db.prepare(`
    UPDATE practice_attempts
    SET direct_answer = ?, specific_example = ?, ownership = ?, result = ?, clarity = ?
    WHERE id = ?
  `).run(
    quality.directAnswer,
    quality.specificExample,
    quality.ownership,
    quality.result,
    quality.clarity,
    id,
  )
  return result.changes ? getPracticeAttempt(db, id) : undefined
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

export function ensureInterviewMilestones(db, interviewId) {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO interview_milestones (interview_id, title, position)
    VALUES (?, ?, ?)
  `)
  DEFAULT_MILESTONES.forEach((title, position) => insert.run(interviewId, title, position))
}

export function listInterviewMilestones(db, interviewId) {
  ensureInterviewMilestones(db, interviewId)
  return db.prepare(`
    SELECT id, interview_id AS interviewId, title, completed, position
    FROM interview_milestones
    WHERE interview_id = ?
    ORDER BY position, id
  `).all(interviewId).map((milestone) => ({ ...milestone, completed: Boolean(milestone.completed) }))
}

export function setInterviewMilestone(db, interviewId, milestoneId, completed) {
  const result = db.prepare(`
    UPDATE interview_milestones SET completed = ?
    WHERE id = ? AND interview_id = ?
  `).run(completed ? 1 : 0, milestoneId, interviewId)
  if (!result.changes) return undefined
  return listInterviewMilestones(db, interviewId).find((milestone) => milestone.id === milestoneId)
}

export function getInterviewWithPractice(db, id) {
  const interview = getInterview(db, id)
  if (!interview) return undefined
  return {
    ...interview,
    attempts: listPracticeAttempts(db, { interviewId: id }),
  }
}

export function listCompanies(db) {
  return db.prepare(`SELECT ${companyColumns} FROM companies ORDER BY display_name, id`).all()
}

export function getCompany(db, id) {
  return db.prepare(`SELECT ${companyColumns} FROM companies WHERE id = ?`).get(id)
}

export function getRoleResearch(db, companyId, roleId) {
  return db.prepare(`SELECT ${roleResearchColumns} FROM role_research WHERE company_id = ? AND id = ?`).get(companyId, roleId)
}

export function getCompanyWorkspace(db, companyId) {
  const company = getCompany(db, companyId)
  if (!company) return undefined
  const roles = db.prepare(`SELECT ${roleResearchColumns} FROM role_research WHERE company_id = ? ORDER BY role_name, id`).all(companyId)
  const interviews = db.prepare(`
    SELECT ${interviewColumns}, role_research_id AS roleResearchId
    FROM interviews WHERE company_id = ? ORDER BY date_time, id
  `).all(companyId)
  return { company, roles, interviews }
}

export function updateCompanyResearch(db, companyId, values) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    UPDATE companies SET facts = ?, talking_points = ?, questions_to_ask = ?, updated_at = ?
    WHERE id = ?
  `).run(values.facts, values.talkingPoints, values.questionsToAsk, timestamp, companyId)
  return result.changes ? getCompany(db, companyId) : undefined
}

export function updateRoleResearch(db, companyId, roleId, values) {
  const timestamp = new Date().toISOString()
  const result = db.prepare(`
    UPDATE role_research SET requirements = ?, talking_points = ?, questions_to_ask = ?, updated_at = ?
    WHERE id = ? AND company_id = ?
  `).run(values.requirements, values.talkingPoints, values.questionsToAsk, timestamp, roleId, companyId)
  return result.changes ? getRoleResearch(db, companyId, roleId) : undefined
}
