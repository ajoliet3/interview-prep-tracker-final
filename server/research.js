export function normalizeCompanyName(value) {
  return String(value ?? '').trim().toLocaleLowerCase()
}

export function normalizeRoleName(value) {
  return String(value ?? '').trim().toLocaleLowerCase()
}

export function researchCompletion(company = {}, role = {}) {
  const missing = []
  if (!company.facts?.trim()) missing.push('company facts')
  if (!company.talkingPoints?.trim()) missing.push('company talking points')
  if (!company.questionsToAsk?.trim()) missing.push('company questions to ask')
  if (!role.requirements?.trim()) missing.push('role requirements')
  if (!role.talkingPoints?.trim()) missing.push('role talking points')
  if (!role.questionsToAsk?.trim()) missing.push('role questions to ask')
  return {
    companyComplete: Boolean(company.facts?.trim()),
    roleComplete: Boolean(role.requirements?.trim()),
    missing,
  }
}
