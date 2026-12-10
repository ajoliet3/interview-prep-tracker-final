import { describe, expect, it } from 'vitest'
import { buildDashboard, recommendQuestions } from '../server/recommendations.js'

describe('recommendations', () => {
  it('prioritizes questions that have never been practiced', () => {
    const questions = [
      { id: 1, category: 'behavioral', prompt: 'Practiced' },
      { id: 2, category: 'behavioral', prompt: 'New' },
    ]
    const attempts = [{ questionId: 1, confidence: 5, createdAt: '2026-09-28T12:00:00.000Z' }]

    const result = recommendQuestions({
      interview: { interviewType: 'behavioral', jobDescription: '', notes: '' },
      questions,
      attempts,
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result[0].id).toBe(2)
  })

  it('ranks low confidence questions ahead of confident questions', () => {
    const result = recommendQuestions({
      interview: { interviewType: 'other', jobDescription: '', notes: '' },
      questions: [
        { id: 1, category: 'behavioral', prompt: 'Confident' },
        { id: 2, category: 'behavioral', prompt: 'Needs work' },
      ],
      attempts: [
        { questionId: 1, confidence: 4, createdAt: '2026-09-28T12:00:00.000Z' },
        { questionId: 2, confidence: 2, createdAt: '2026-09-28T12:00:00.000Z' },
      ],
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result.map((question) => question.id)).toEqual([2, 1])
    expect(result[0]).toMatchObject({ bestConfidence: 2, reasons: ['Low confidence (2/5)'] })
  })

  it('uses the latest confidence for urgency while retaining the best confidence summary', () => {
    const result = recommendQuestions({
      interview: { interviewType: 'other', jobDescription: '', notes: '' },
      questions: [
        { id: 1, category: 'behavioral', prompt: 'Improved answer' },
        { id: 2, category: 'behavioral', prompt: 'Current concern' },
      ],
      attempts: [
        { questionId: 1, confidence: 1, createdAt: '2026-09-01T12:00:00.000Z' },
        { questionId: 1, confidence: 5, createdAt: '2026-09-28T12:00:00.000Z' },
        { questionId: 2, confidence: 5, createdAt: '2026-09-01T12:00:00.000Z' },
        { questionId: 2, confidence: 2, createdAt: '2026-09-28T12:00:00.000Z' },
      ],
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result.map((question) => question.id)).toEqual([2, 1])
    expect(result[0]).toMatchObject({
      latestConfidence: 2,
      bestConfidence: 5,
      reasons: ['Low confidence (2/5)'],
    })
    expect(result[1]).toMatchObject({
      latestConfidence: 5,
      bestConfidence: 5,
      reasons: [],
    })
  })

  it('marks practice older than fourteen days as stale', () => {
    const result = recommendQuestions({
      interview: { interviewType: 'behavioral', jobDescription: '', notes: '' },
      questions: [{ id: 1, category: 'behavioral', prompt: 'Older practice' }],
      attempts: [{ questionId: 1, confidence: 4, createdAt: '2026-09-14T11:59:59.999Z' }],
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result[0]).toMatchObject({
      lastPracticedAt: '2026-09-14T11:59:59.999Z',
      bestConfidence: 4,
      isStale: true,
    })
    expect(result[0].reasons).toContain('Last practiced more than 14 days ago')
  })

  it('builds dashboard progress by category', () => {
    const result = buildDashboard({
      interviews: [],
      questions: [{ id: 1, category: 'behavioral' }],
      attempts: [],
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result.categoryProgress).toEqual([
      { category: 'behavioral', practiced: 0, total: 1 },
    ])
  })

  it('sorts upcoming interviews and selects recommendations for the next one', () => {
    const result = buildDashboard({
      interviews: [
        { id: 1, interviewType: 'technical', dateTime: '2026-10-02T12:00:00.000Z', jobDescription: '', notes: '' },
        { id: 2, interviewType: 'behavioral', dateTime: '2026-10-01T12:00:00.000Z', jobDescription: '', notes: '' },
      ],
      questions: [
        { id: 1, category: 'technical/analytics', prompt: 'Technical question' },
        { id: 2, category: 'behavioral', prompt: 'Behavioral question' },
      ],
      attempts: [],
      now: new Date('2026-09-29T12:00:00.000Z'),
    })

    expect(result.upcomingInterviews.map((interview) => interview.id)).toEqual([2, 1])
    expect(result.needsPractice.map((question) => question.id)).toEqual([2, 1])
  })
})
