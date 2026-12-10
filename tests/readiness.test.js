import { describe, expect, it } from 'vitest'
import { calculateAnswerQuality, calculateReadiness } from '../server/readiness.js'

const reviewedAttempt = (scores) => ({
  directAnswer: scores[0],
  specificExample: scores[1],
  ownership: scores[2],
  result: scores[3],
  clarity: scores[4],
})

describe('readiness scoring', () => {
  it('averages reviewed answer quality on a ten-point scale and percentage', () => {
    expect(calculateAnswerQuality([
      reviewedAttempt([2, 2, 2, 2, 2]),
      reviewedAttempt([1, 1, 1, 1, 1]),
      { confidence: 5, answer: 'Not reviewed yet' },
    ])).toEqual({ reviewedCount: 2, averageScore: 7.5, percentage: 75 })
  })

  it('returns an unscored answer-quality component without reviewed attempts', () => {
    expect(calculateAnswerQuality([{ confidence: 4, answer: 'Only confidence' }])).toEqual({
      reviewedCount: 0,
      averageScore: null,
      percentage: null,
    })
  })

  it('combines milestone and answer-quality percentages when both exist', () => {
    expect(calculateReadiness(
      [{ completed: true }, { completed: false }, { completed: true }, { completed: true }],
      { percentage: 80 },
    )).toEqual({
      milestonePercentage: 75,
      answerQualityPercentage: 80,
      readinessPercentage: 77.5,
      status: 'readying',
    })
  })

  it('explains missing components instead of treating them as zero', () => {
    expect(calculateReadiness([{ completed: true }, { completed: false }], {
      percentage: null,
    })).toEqual({
      milestonePercentage: 50,
      answerQualityPercentage: null,
      readinessPercentage: 50,
      status: 'in-progress',
    })

    expect(calculateReadiness([], { percentage: null })).toEqual({
      milestonePercentage: 0,
      answerQualityPercentage: null,
      readinessPercentage: null,
      status: 'not-started',
    })
  })
})
