export const QUALITY_CRITERIA = [
  { key: 'directAnswer', label: 'Directly answers the question' },
  { key: 'specificExample', label: 'Uses a specific example' },
  { key: 'ownership', label: 'Explains your actions or ownership' },
  { key: 'result', label: 'Includes a result or measurable outcome' },
  { key: 'clarity', label: 'Is clear and concise' },
]

export function formatScore(value) {
  return value === null || value === undefined ? 'Not scored' : `${Math.round(value)}%`
}

export function statusMessage(status) {
  if (status === 'readying') return 'Both preparation and answer quality are contributing.'
  if (status === 'in-progress') return 'Keep going: one part of your preparation is still unscored.'
  return 'Start a milestone or review an answer to begin measuring readiness.'
}
