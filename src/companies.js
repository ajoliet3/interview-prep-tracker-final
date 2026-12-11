export const COMPANY_FIELDS = [
  { key: 'facts', label: 'Company facts', required: true },
  { key: 'talkingPoints', label: 'General talking points', required: false },
  { key: 'questionsToAsk', label: 'General questions to ask', required: false },
]

export const ROLE_FIELDS = [
  { key: 'requirements', label: 'Role requirements', required: true },
  { key: 'talkingPoints', label: 'Role-specific talking points', required: false },
  { key: 'questionsToAsk', label: 'Role-specific questions to ask', required: false },
]

export function missingResearchMessage(missing = []) {
  return missing.length ? `Still to research: ${missing.join(', ')}.` : 'Required research is complete.'
}
