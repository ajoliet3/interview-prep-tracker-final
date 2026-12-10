const QUALITY_FIELDS = ['directAnswer', 'specificExample', 'ownership', 'result', 'clarity']

export function calculateAnswerQuality(attempts) {
  const reviewed = attempts.filter((attempt) => QUALITY_FIELDS.every((field) => (
    Number.isInteger(attempt[field]) && attempt[field] >= 0 && attempt[field] <= 2
  )))
  if (!reviewed.length) return { reviewedCount: 0, averageScore: null, percentage: null }

  const total = reviewed.reduce((sum, attempt) => (
    sum + QUALITY_FIELDS.reduce((score, field) => score + attempt[field], 0)
  ), 0)
  const averageScore = total / reviewed.length
  return {
    reviewedCount: reviewed.length,
    averageScore,
    percentage: (averageScore / QUALITY_FIELDS.length / 2) * 100,
  }
}

export function calculateReadiness(milestones, quality) {
  const milestonePercentage = milestones.length
    ? (milestones.filter((milestone) => milestone.completed).length / milestones.length) * 100
    : 0
  const answerQualityPercentage = quality.percentage ?? null
  const components = []
  if (milestones.length) components.push(milestonePercentage)
  if (answerQualityPercentage !== null) components.push(answerQualityPercentage)
  const readinessPercentage = components.length === 2
    ? components.reduce((sum, value) => sum + value, 0) / components.length
    : components.length === 1 && (milestonePercentage > 0 || answerQualityPercentage !== null)
      ? components[0]
      : null

  return {
    milestonePercentage,
    answerQualityPercentage,
    readinessPercentage,
    status: readinessPercentage !== null && components.length === 2
      ? 'readying'
      : components.length
        ? 'in-progress'
        : 'not-started',
  }
}

export { QUALITY_FIELDS }
