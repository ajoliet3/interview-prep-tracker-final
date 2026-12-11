import { describe, expect, it } from 'vitest'
import { normalizeCompanyName, normalizeRoleName, researchCompletion } from '../server/research.js'

describe('company research helpers', () => {
  it('normalizes company and role names for reuse', () => {
    expect(normalizeCompanyName('  Figma  ')).toBe('figma')
    expect(normalizeCompanyName('FIGMA')).toBe('figma')
    expect(normalizeRoleName(' Operations Intern ')).toBe('operations intern')
  })

  it('reports exactly which company and role research is missing', () => {
    expect(researchCompletion(
      { facts: '', talkingPoints: 'A point', questionsToAsk: '' },
      { requirements: '', talkingPoints: 'A role point', questionsToAsk: '' },
    )).toEqual({
      companyComplete: false,
      roleComplete: false,
      missing: ['company facts', 'company questions to ask', 'role requirements', 'role questions to ask'],
    })

    expect(researchCompletion(
      { facts: 'Facts', talkingPoints: '', questionsToAsk: '' },
      { requirements: 'Requirements', talkingPoints: '', questionsToAsk: '' },
    )).toEqual({
      companyComplete: true,
      roleComplete: true,
      missing: ['company talking points', 'company questions to ask', 'role talking points', 'role questions to ask'],
    })
  })
})
