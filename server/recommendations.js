const STALE_PRACTICE_DAYS = 14
const DAY_IN_MS = 24 * 60 * 60 * 1000
const DASHBOARD_RECOMMENDATION_LIMIT = 5

const CATEGORY_KEYWORDS = {
  behavioral: ['behavioral', 'recruiter'],
  'supply-chain/operations': ['supply-chain', 'supply chain', 'operations', 'logistics'],
  'technical/analytics': ['technical', 'analytics', 'data', 'sql'],
  'company-specific': ['company-specific', 'company specific', 'company'],
}

function interviewText(interview) {
  return [interview.interviewType, interview.jobDescription, interview.notes]
    .filter((value) => typeof value === 'string')
    .join(' ')
    .toLowerCase()
}

function matchingCategories(interview) {
  const text = interviewText(interview)
  return new Set(Object.entries(CATEGORY_KEYWORDS)
    .filter(([, keywords]) => keywords.some((keyword) => text.includes(keyword)))
    .map(([category]) => category))
}

function attemptsByQuestion(attempts) {
  return attempts.reduce((grouped, attempt) => {
    const questionAttempts = grouped.get(attempt.questionId) ?? []
    questionAttempts.push(attempt)
    grouped.set(attempt.questionId, questionAttempts)
    return grouped
  }, new Map())
}

function latestAttempt(attempts) {
  return attempts.reduce((latest, attempt) => {
    if (!latest || new Date(attempt.createdAt).getTime() > new Date(latest.createdAt).getTime()) {
      return attempt
    }
    return latest
  }, undefined)
}

function bestConfidence(attempts) {
  return attempts.reduce((best, attempt) => Math.max(best, attempt.confidence), 0) || null
}

function isStale(lastPracticedAt, now) {
  if (!lastPracticedAt) return false
  return now.getTime() - new Date(lastPracticedAt).getTime() > STALE_PRACTICE_DAYS * DAY_IN_MS
}

export function recommendQuestions({ interview, questions, attempts, now = new Date() }) {
  const currentTime = new Date(now)
  const matchedCategories = matchingCategories(interview)
  const noCategoriesMatched = matchedCategories.size === 0
  const questionAttempts = attemptsByQuestion(attempts)

  return questions.map((question) => {
    const practice = questionAttempts.get(question.id) ?? []
    const latest = latestAttempt(practice)
    const lastPracticedAt = latest?.createdAt ?? null
    const latestConfidence = latest?.confidence ?? null
    const confidence = bestConfidence(practice)
    const stale = isStale(lastPracticedAt, currentTime)
    const categoryMatches = noCategoriesMatched || matchedCategories.has(question.category)
    const reasons = []
    let score = 1

    if (!practice.length) {
      score += 100
      reasons.push('Never practiced')
    }
    if (latestConfidence !== null && latestConfidence <= 2) {
      score += 50
      reasons.push(`Low confidence (${latestConfidence}/5)`)
    }
    if (stale) {
      score += 20
      reasons.push('Last practiced more than 14 days ago')
    }
    if (categoryMatches && !noCategoriesMatched) {
      score += 10
      reasons.push('Matches this interview')
    }

    return {
      ...question,
      reasons,
      lastPracticedAt,
      latestConfidence,
      bestConfidence: confidence,
      isStale: stale,
      score,
    }
  }).sort((first, second) => second.score - first.score || first.id - second.id)
}

export function buildDashboard({ interviews, questions, attempts, now = new Date() }) {
  const currentTime = new Date(now)
  const upcomingInterviews = interviews
    .filter((interview) => new Date(interview.dateTime).getTime() >= currentTime.getTime())
    .sort((first, second) => new Date(first.dateTime).getTime() - new Date(second.dateTime).getTime() || first.id - second.id)
  const needsPractice = upcomingInterviews.length
    ? recommendQuestions({
      interview: upcomingInterviews[0],
      questions,
      attempts,
      now: currentTime,
    }).slice(0, DASHBOARD_RECOMMENDATION_LIMIT)
    : []
  const practicedQuestionIds = new Set(attempts.map((attempt) => attempt.questionId))
  const categoryProgress = [...new Set(questions.map((question) => question.category))]
    .sort()
    .map((category) => {
      const categoryQuestions = questions.filter((question) => question.category === category)
      return {
        category,
        practiced: categoryQuestions.filter((question) => practicedQuestionIds.has(question.id)).length,
        total: categoryQuestions.length,
      }
    })

  return { upcomingInterviews, needsPractice, categoryProgress }
}
