import { useEffect, useState } from 'react'
import { COMPANY_FIELDS, ROLE_FIELDS, missingResearchMessage } from './companies'

function fieldsFrom(record, fields) {
  return Object.fromEntries(fields.map(({ key }) => [key, record?.[key] || '']))
}

export function CompanyWorkspace({ error, loading, onSaveCompany, onSaveRole, saving, workspace }) {
  const [selectedRoleId, setSelectedRoleId] = useState(null)
  const [companyForm, setCompanyForm] = useState(() => fieldsFrom(workspace?.company, COMPANY_FIELDS))
  const [roleForm, setRoleForm] = useState(() => fieldsFrom(workspace?.roles?.[0], ROLE_FIELDS))

  useEffect(() => {
    setCompanyForm(fieldsFrom(workspace?.company, COMPANY_FIELDS))
    const nextRole = workspace?.roles?.find((role) => role.id === selectedRoleId) || workspace?.roles?.[0]
    setSelectedRoleId(nextRole?.id ?? null)
    setRoleForm(fieldsFrom(nextRole, ROLE_FIELDS))
  }, [workspace])

  function chooseRole(event) {
    const role = workspace.roles.find((item) => item.id === Number(event.target.value))
    setSelectedRoleId(role.id)
    setRoleForm(fieldsFrom(role, ROLE_FIELDS))
  }

  if (loading) return <section aria-live="polite" className="loading-state"><span className="loading-dot" aria-hidden="true" />Loading company research…</section>
  if (error) return <section className="content-section"><p className="form-error" role="alert">{error}</p></section>
  if (!workspace) return <div className="empty-state"><p>Select a company to open its research workspace.</p></div>

  const selectedRole = workspace.roles.find((role) => role.id === selectedRoleId) || workspace.roles[0]
  return (
    <div className="page-grid company-workspace">
      <section className="page-intro">
        <p className="section-kicker">Company research</p>
        <h2>{workspace.company.displayName}</h2>
        <p>{workspace.interviews.length} associated interview{workspace.interviews.length === 1 ? '' : 's'} · {workspace.roles.length} role section{workspace.roles.length === 1 ? '' : 's'}</p>
      </section>

      <section className="form-panel research-form">
        <div className="section-heading"><div><p className="section-kicker">Shared research</p><h2>About the company</h2></div></div>
        <p className="field-help">{missingResearchMessage(workspace.company.facts ? [] : ['company facts'])}</p>
        {COMPANY_FIELDS.map(({ key, label }) => (
          <label key={key}>{label}
            <textarea rows="4" value={companyForm[key]} onChange={(event) => setCompanyForm((current) => ({ ...current, [key]: event.target.value }))} />
          </label>
        ))}
        <button className="primary-button" disabled={saving} onClick={() => onSaveCompany(companyForm)} type="button">{saving ? 'Saving…' : 'Save company research'}</button>
      </section>

      <section className="form-panel research-form">
        <div className="section-heading"><div><p className="section-kicker">Role research</p><h2>Prepare for this role</h2></div></div>
        <label>Role<select onChange={chooseRole} value={selectedRole?.id ?? ''}>{workspace.roles.map((role) => <option key={role.id} value={role.id}>{role.roleName}</option>)}</select></label>
        {selectedRole && <>
          <p className="field-help">{missingResearchMessage(selectedRole.requirements ? [] : ['role requirements'])}</p>
          {ROLE_FIELDS.map(({ key, label }) => (
            <label key={key}>{label}
              <textarea rows="4" value={roleForm[key]} onChange={(event) => setRoleForm((current) => ({ ...current, [key]: event.target.value }))} />
            </label>
          ))}
          <button className="primary-button" disabled={saving} onClick={() => onSaveRole(selectedRole.id, roleForm)} type="button">{saving ? 'Saving…' : 'Save role research'}</button>
        </>}
      </section>

      <section className="content-section">
        <div className="section-heading"><div><p className="section-kicker">Connected interviews</p><h2>Interview schedule</h2></div></div>
        {workspace.interviews.length ? <div className="interview-list">{workspace.interviews.map((interview) => <article className="list-card" key={interview.id}><div><p className="card-meta">{interview.interviewType}</p><h3>{interview.role}</h3><p>{new Date(interview.dateTime).toLocaleString()}</p></div></article>)}</div> : <p className="context-note">No current interviews, but this research remains saved.</p>}
      </section>
    </div>
  )
}
