import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createPracticeAttempt,
  createQuestion,
  createInterview,
  deleteQuestion,
  deleteInterview,
  getDashboard,
  getInterviewReadiness,
  getCompanyWorkspace,
  getRecommendations,
  listCompanies,
  listInterviews,
  listPracticeAttempts,
  listQuestions,
  updateQuestion,
  updateInterview,
  updateMilestone,
  updateCompanyResearch,
  updatePracticeQuality,
  updateRoleResearch,
} from './api'
import { checkPassword } from './api'
import { createInFlightGuard } from './inFlightGuard'
import { clearPassword, readPassword, savePassword } from './password'
import { AnswerQualityReview } from './AnswerQualityReview'
import { ReadinessPanel } from './ReadinessPanel'
import { CompanyWorkspace } from './CompanyWorkspace'
import './App.css'

const emptyInterview = {
  company: '',
  role: '',
  interviewType: 'behavioral',
  dateTime: '',
  jobDescription: '',
  notes: '',
}

const interviewTypes = [
  'behavioral',
  'case',
  'technical',
  'recruiter screen',
  'other',
]

const questionCategories = [
  'behavioral',
  'supply-chain/operations',
  'technical/analytics',
  'company-specific',
]

const emptyQuestion = {
  prompt: '',
  category: questionCategories[0],
}

function toDateTimeInput(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 16)
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return offsetDate.toISOString().slice(0, 16)
}

function displayDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function progressLabel(category) {
  return category.replaceAll('/', ' / ')
}

function sameInterviewDraft(first, second) {
  return ['company', 'role', 'interviewType', 'dateTime', 'jobDescription', 'notes']
    .every((field) => first[field] === second[field])
}

function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [passwordDraft, setPasswordDraft] = useState(() => readPassword())
  const [passwordError, setPasswordError] = useState('')
  const [checkingPassword, setCheckingPassword] = useState(false)
  const [view, setView] = useState('dashboard')
  const [dashboard, setDashboard] = useState(null)
  const [readiness, setReadiness] = useState(null)
  const [readinessLoading, setReadinessLoading] = useState(false)
  const [readinessError, setReadinessError] = useState('')
  const [companies, setCompanies] = useState([])
  const [companyWorkspace, setCompanyWorkspace] = useState(null)
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [companyLoading, setCompanyLoading] = useState(false)
  const [companyError, setCompanyError] = useState('')
  const [companySaving, setCompanySaving] = useState(false)
  const [interviews, setInterviews] = useState([])
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [apiError, setApiError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [pendingInterviewSave, setPendingInterviewSave] = useState(null)
  const [form, setForm] = useState(emptyInterview)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [practiceInterviewId, setPracticeInterviewId] = useState(null)
  const [questionForm, setQuestionForm] = useState(emptyQuestion)
  const [editingQuestionId, setEditingQuestionId] = useState(null)
  const [questionError, setQuestionError] = useState('')
  const [questionSaving, setQuestionSaving] = useState(false)
  const [questionCategoryFilter, setQuestionCategoryFilter] = useState('all')
  const [questionSearch, setQuestionSearch] = useState('')
  const [recommendations, setRecommendations] = useState([])
  const [practiceDraft, setPracticeDraft] = useState({
    interviewId: null,
    questionId: null,
    answer: '',
    confidence: null,
  })
  const [practiceError, setPracticeError] = useState('')
  const [recommendationError, setRecommendationError] = useState('')
  const [practiceSaving, setPracticeSaving] = useState(false)
  const [practiceLoading, setPracticeLoading] = useState(false)
  const [practiceComplete, setPracticeComplete] = useState(false)
  const [pendingQualityReview, setPendingQualityReview] = useState(null)
  const [qualityReviewError, setQualityReviewError] = useState('')
  const [qualityReviewSaving, setQualityReviewSaving] = useState(false)
  const [practiceHistory, setPracticeHistory] = useState([])
  const [practiceHistoryError, setPracticeHistoryError] = useState('')
  const [practiceHistoryLoading, setPracticeHistoryLoading] = useState(false)
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0)
  const practiceRequestId = useRef(0)
  const practiceSaveGuard = useRef(createInFlightGuard()).current

  const refreshData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    setApiError('')
    try {
      const [nextDashboard, nextInterviews, nextQuestions] = await Promise.all([
        getDashboard(),
        listInterviews(),
        listQuestions(),
      ])
      setDashboard(nextDashboard)
      setInterviews(nextInterviews)
      setQuestions(nextQuestions)
      return true
    } catch (error) {
      setApiError(error.message || 'Unable to load your interview data.')
      return false
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [])

  const loadReadiness = useCallback(async (interviewId) => {
    if (!interviewId) {
      setReadiness(null)
      return false
    }
    setReadinessLoading(true)
    setReadinessError('')
    try {
      setReadiness(await getInterviewReadiness(interviewId))
      return true
    } catch (error) {
      setReadinessError(error.message || 'Unable to load the readiness plan.')
      return false
    } finally {
      setReadinessLoading(false)
    }
  }, [])

  const loadCompanyWorkspace = useCallback(async (companyId) => {
    if (!companyId) return false
    setCompanyLoading(true)
    setCompanyError('')
    try {
      setSelectedCompanyId(companyId)
      setCompanyWorkspace(await getCompanyWorkspace(companyId))
      return true
    } catch (error) {
      setCompanyError(error.message || 'Unable to load company research.')
      return false
    } finally {
      setCompanyLoading(false)
    }
  }, [])

  const loadCompanies = useCallback(async () => {
    setCompanyError('')
    try {
      const result = await listCompanies()
      setCompanies(result)
      const companyId = selectedCompanyId || result[0]?.id
      if (companyId) await loadCompanyWorkspace(companyId)
    } catch (error) {
      setCompanyError(error.message || 'Unable to load companies.')
    }
  }, [loadCompanyWorkspace, selectedCompanyId])

  useEffect(() => {
    if (authenticated) refreshData()
  }, [authenticated, refreshData])

  useEffect(() => {
    if (!authenticated) return
    void loadReadiness(dashboard?.upcomingInterviews?.[0]?.id)
  }, [authenticated, dashboard?.upcomingInterviews?.[0]?.id, loadReadiness])

  useEffect(() => {
    if (authenticated && view === 'companies') void loadCompanies()
  }, [authenticated, loadCompanies, view])

  async function unlockApp(event) {
    event.preventDefault()
    setCheckingPassword(true)
    setPasswordError('')
    try {
      savePassword(passwordDraft)
      await checkPassword(passwordDraft)
      setAuthenticated(true)
    } catch (error) {
      clearPassword()
      setPasswordError(error.message || 'Unable to verify that password.')
    } finally {
      setCheckingPassword(false)
    }
  }

  const loadPracticeRecommendations = useCallback(async (interviewId) => {
    const requestId = ++practiceRequestId.current
    setPracticeLoading(true)
    setPracticeError('')
    setRecommendationError('')
    setRecommendations([])
    setPracticeDraft({ interviewId, questionId: null, answer: '', confidence: null })
    try {
      const result = await getRecommendations(interviewId)
      if (practiceRequestId.current !== requestId) return false
      const questionId = result.recommendations[0]?.id ?? null
      setRecommendations(result.recommendations)
      setPracticeDraft({ interviewId, questionId, answer: '', confidence: null })
      return true
    } catch (error) {
      if (practiceRequestId.current !== requestId) return false
      setRecommendations([])
      setPracticeDraft({ interviewId, questionId: null, answer: '', confidence: null })
      setRecommendationError(error.message || 'Unable to load practice recommendations.')
      return false
    } finally {
      if (practiceRequestId.current === requestId) setPracticeLoading(false)
    }
  }, [])

  function changeView(nextView) {
    setView(nextView)
    setFormError('')
    setQuestionError('')
  }

  function beginPractice(interviewId) {
    setPracticeInterviewId(interviewId)
    setPracticeDraft({ interviewId, questionId: null, answer: '', confidence: null })
    setRecommendations([])
    setPracticeError('')
    setRecommendationError('')
    setPracticeComplete(false)
    changeView('practice')
  }

  function updateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function resetForm() {
    setEditingId(null)
    setPendingInterviewSave(null)
    setForm(emptyInterview)
    setFormError('')
  }

  function editInterview(interview) {
    setPendingInterviewSave(null)
    setEditingId(interview.id)
    setForm({
      company: interview.company,
      role: interview.role,
      interviewType: interview.interviewType,
      dateTime: toDateTimeInput(interview.dateTime),
      jobDescription: interview.jobDescription || '',
      notes: interview.notes || '',
    })
    setFormError('')
  }

  async function saveInterview(event) {
    event.preventDefault()
    const requiredFields = [
      ['company', 'Company'],
      ['role', 'Role'],
      ['interviewType', 'Interview type'],
      ['dateTime', 'Date and time'],
    ]
    const missing = requiredFields.find(([field]) => !form[field].trim())
    if (missing) {
      setFormError(`${missing[1]} is required.`)
      return
    }

    const interview = {
      ...form,
      company: form.company.trim(),
      role: form.role.trim(),
      interviewType: form.interviewType.trim(),
      jobDescription: form.jobDescription.trim(),
      notes: form.notes.trim(),
    }

    setSaving(true)
    setFormError('')
    try {
      if (!editingId && pendingInterviewSave?.draft && sameInterviewDraft(pendingInterviewSave.draft, interview)) {
        if (await refreshData(false)) resetForm()
        return
      }
      if (!editingId && pendingInterviewSave) setPendingInterviewSave(null)

      if (editingId) {
        await updateInterview(editingId, interview)
      } else {
        await createInterview(interview)
      }
      if (await refreshData(false)) {
        resetForm()
      } else if (!editingId) {
        setPendingInterviewSave({ draft: interview })
      }
    } catch (error) {
      setFormError(error.message || 'Unable to save this interview.')
    } finally {
      setSaving(false)
    }
  }

  async function removeInterview(interview) {
    if (!window.confirm(`Delete the ${interview.role} interview at ${interview.company}?`)) return

    setApiError('')
    try {
      await deleteInterview(interview.id)
      if (editingId === interview.id) resetForm()
      await refreshData(false)
    } catch (error) {
      setApiError(error.message || 'Unable to delete this interview.')
    }
  }

  function updateQuestionForm(event) {
    const { name, value } = event.target
    setQuestionForm((current) => ({ ...current, [name]: value }))
  }

  function resetQuestionForm() {
    setEditingQuestionId(null)
    setQuestionForm(emptyQuestion)
    setQuestionError('')
  }

  function editQuestion(question) {
    setEditingQuestionId(question.id)
    setQuestionForm({ prompt: question.prompt, category: question.category })
    setQuestionError('')
  }

  async function saveQuestion(event) {
    event.preventDefault()
    const prompt = questionForm.prompt.trim()
    if (!prompt) {
      setQuestionError('Question prompt is required.')
      return
    }

    setQuestionSaving(true)
    setQuestionError('')
    try {
      const question = { prompt, category: questionForm.category }
      if (editingQuestionId) {
        await updateQuestion(editingQuestionId, question)
      } else {
        await createQuestion(question)
      }
      if (await refreshData(false)) resetQuestionForm()
    } catch (error) {
      setQuestionError(error.message || 'Unable to save this question.')
    } finally {
      setQuestionSaving(false)
    }
  }

  async function removeQuestion(question) {
    if (!window.confirm('Delete this custom question?')) return

    setQuestionError('')
    try {
      await deleteQuestion(question.id)
      if (editingQuestionId === question.id) resetQuestionForm()
      await refreshData(false)
    } catch (error) {
      setQuestionError(error.message || 'Unable to delete this question.')
    }
  }

  useEffect(() => {
    if (view !== 'practice' || !practiceInterviewId) return undefined
    void loadPracticeRecommendations(practiceInterviewId)
    return () => {
      practiceRequestId.current += 1
    }
  }, [loadPracticeRecommendations, practiceInterviewId, view])

  useEffect(() => {
    if (view !== 'history') return undefined
    let current = true
    setPracticeHistoryLoading(true)
    setPracticeHistoryError('')
    listPracticeAttempts()
      .then((attempts) => {
        if (current) setPracticeHistory(attempts)
      })
      .catch((error) => {
        if (current) {
          setPracticeHistory([])
          setPracticeHistoryError(error.message || 'Unable to load practice history.')
        }
      })
      .finally(() => {
        if (current) setPracticeHistoryLoading(false)
      })
    return () => {
      current = false
    }
  }, [historyRefreshKey, view])

  async function toggleReadinessMilestone(milestoneId, completed) {
    if (!readiness?.interview?.id) return
    try {
      await updateMilestone(readiness.interview.id, milestoneId, completed)
      await Promise.all([
        loadReadiness(readiness.interview.id),
        refreshData(false),
      ])
    } catch (error) {
      setReadinessError(error.message || 'Unable to update this milestone.')
    }
  }

  function openCompanyResearch(companyId) {
    changeView('companies')
    void loadCompanyWorkspace(companyId)
  }

  async function saveCompany(values) {
    if (!selectedCompanyId) return
    setCompanySaving(true)
    setCompanyError('')
    try {
      await updateCompanyResearch(selectedCompanyId, values)
      await loadCompanies()
    } catch (error) {
      setCompanyError(error.message || 'Unable to save company research.')
    } finally {
      setCompanySaving(false)
    }
  }

  async function saveRole(roleId, values) {
    if (!selectedCompanyId) return
    setCompanySaving(true)
    setCompanyError('')
    try {
      await updateRoleResearch(selectedCompanyId, roleId, values)
      await loadCompanies()
      await refreshData(false)
    } catch (error) {
      setCompanyError(error.message || 'Unable to save role research.')
    } finally {
      setCompanySaving(false)
    }
  }

  async function saveQualityReview(quality) {
    if (!pendingQualityReview?.attempt?.id) return
    setQualityReviewSaving(true)
    setQualityReviewError('')
    try {
      await updatePracticeQuality(pendingQualityReview.attempt.id, quality)
      setPendingQualityReview(null)
      await Promise.all([
        refreshData(false),
        loadReadiness(practiceInterviewId),
        loadPracticeRecommendations(practiceInterviewId),
      ])
    } catch (error) {
      setQualityReviewError(error.message || 'Unable to save this answer-quality review.')
    } finally {
      setQualityReviewSaving(false)
    }
  }

  async function savePractice(event) {
    event.preventDefault()
    const answer = practiceDraft.answer.trim()
    const question = recommendations[0]
    if (
      !question
      || practiceDraft.interviewId !== practiceInterviewId
      || practiceDraft.questionId !== question.id
    ) {
      setPracticeError('This practice question changed. Review the current recommendation before saving.')
      return
    }
    if (!answer && !practiceDraft.confidence) {
      setPracticeError('Write an answer and choose a confidence rating before saving.')
      return
    }
    if (!answer) {
      setPracticeError('Write an answer before saving.')
      return
    }
    if (!practiceDraft.confidence) {
      setPracticeError('Choose a confidence rating before saving.')
      return
    }

    await practiceSaveGuard.run(async () => {
      setPracticeSaving(true)
      setPracticeError('')
      try {
        const createdAttempt = await createPracticeAttempt({
          interviewId: practiceDraft.interviewId,
          questionId: practiceDraft.questionId,
          answer,
          confidence: practiceDraft.confidence,
        })
        setPendingQualityReview({ attempt: createdAttempt, question })
        setPracticeComplete(true)
        await Promise.all([
          refreshData(false),
          loadPracticeRecommendations(practiceInterviewId),
        ])
      } catch (error) {
        setPracticeError(error.message || 'Unable to save this practice response.')
      } finally {
        setPracticeSaving(false)
      }
    })
  }

  const upcomingInterviews = dashboard?.upcomingInterviews ?? []
  const needsPractice = dashboard?.needsPractice ?? []
  const categoryProgress = dashboard?.categoryProgress ?? []
  const practiceInterview = interviews.find((interview) => interview.id === practiceInterviewId)

  if (!authenticated) {
    return (
      <main className="password-page">
        <form className="password-panel" onSubmit={unlockApp}>
          <p className="eyebrow">Interview Prep Tracker</p>
          <h1>Enter the shared password</h1>
          <p>This class deployment uses one password to protect its interview data.</p>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
          <label>Password
            <input autoComplete="current-password" onChange={(event) => setPasswordDraft(event.target.value)} required type="password" value={passwordDraft} />
          </label>
          <button className="primary-button" disabled={checkingPassword} type="submit">{checkingPassword ? 'Checking…' : 'Open tracker'}</button>
        </form>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <header className="site-header">
        <div>
          <p className="eyebrow">Interview preparation</p>
          <h1>Interview Prep Tracker</h1>
        </div>
        <nav aria-label="Main navigation" className="main-nav">
          {['dashboard', 'interviews', 'companies', 'questions', 'practice', 'history'].map((item) => (
            <button
              aria-current={view === item ? 'page' : undefined}
              className={view === item ? 'nav-link active' : 'nav-link'}
              key={item}
              onClick={() => changeView(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      {apiError && (
        <div className="api-error" role="alert">
          <span>{apiError}</span>
          <button className="text-button" onClick={() => refreshData()} type="button">Try again</button>
        </div>
      )}

      {loading ? (
        <section aria-live="polite" className="loading-state">
          <span className="loading-dot" aria-hidden="true" />
          Loading your preparation plan…
        </section>
      ) : (
        <>
          {view === 'dashboard' && (
            <Dashboard
              categoryProgress={categoryProgress}
              interviews={upcomingInterviews}
              needsPractice={needsPractice}
              onToggleMilestone={toggleReadinessMilestone}
              onOpenResearch={openCompanyResearch}
              researchReminder={dashboard?.researchReminder}
              readiness={readiness}
              readinessError={readinessError}
              readinessLoading={readinessLoading}
              onManageInterviews={() => changeView('interviews')}
              onStartPractice={beginPractice}
            />
          )}
          {view === 'interviews' && (
            <InterviewManager
              editingId={editingId}
              form={form}
              formError={formError}
              interviews={interviews}
              onCancel={resetForm}
              onChange={updateForm}
              onDelete={removeInterview}
              onEdit={editInterview}
              onSubmit={saveInterview}
              saving={saving}
            />
          )}
          {view === 'questions' && (
            <QuestionLibrary
              categoryFilter={questionCategoryFilter}
              editingId={editingQuestionId}
              form={questionForm}
              formError={questionError}
              onCancel={resetQuestionForm}
              onCategoryFilterChange={setQuestionCategoryFilter}
              onChange={updateQuestionForm}
              onDelete={removeQuestion}
              onEdit={editQuestion}
              onSearchChange={setQuestionSearch}
              onSubmit={saveQuestion}
              questions={questions}
              saving={questionSaving}
              search={questionSearch}
            />
          )}
          {view === 'companies' && (
            <CompaniesView
              companies={companies}
              error={companyError}
              loading={companyLoading}
              onSelect={loadCompanyWorkspace}
              selectedCompanyId={selectedCompanyId}
              onSaveCompany={saveCompany}
              onSaveRole={saveRole}
              saving={companySaving}
              workspace={companyWorkspace}
            />
          )}
          {view === 'practice' && (
            <PracticeView
              answer={practiceDraft.answer}
              complete={practiceComplete}
              confidence={practiceDraft.confidence}
              error={practiceError}
              interview={practiceInterview}
              loading={practiceLoading}
              onSaveQuality={saveQualityReview}
              onAnswerChange={(event) => setPracticeDraft((current) => ({ ...current, answer: event.target.value }))}
              onChooseConfidence={(confidence) => setPracticeDraft((current) => ({ ...current, confidence }))}
              onDone={() => changeView('dashboard')}
              onNext={() => {
                setPracticeComplete(false)
                void loadPracticeRecommendations(practiceInterviewId)
              }}
              onRetry={() => void loadPracticeRecommendations(practiceInterviewId)}
              onSubmit={savePractice}
              question={recommendations[0]}
              qualityReview={pendingQualityReview}
              qualityReviewError={qualityReviewError}
              qualityReviewSaving={qualityReviewSaving}
              recommendationError={recommendationError}
              saving={practiceSaving}
            />
          )}
          {view === 'history' && (
            <PracticeHistory
              attempts={practiceHistory}
              error={practiceHistoryError}
              interviews={interviews}
              loading={practiceHistoryLoading}
              onRetry={() => setHistoryRefreshKey((key) => key + 1)}
              questions={questions}
            />
          )}
        </>
      )}
    </main>
  )
}

function CompaniesView({ companies, error, loading, onSelect, selectedCompanyId, onSaveCompany, onSaveRole, saving, workspace }) {
  return (
    <div className="page-grid companies-page">
      <section className="page-intro">
        <p className="section-kicker">Companies</p>
        <h2>Research once, prepare better.</h2>
        <p>Keep company facts reusable while tailoring requirements and talking points to each role.</p>
      </section>
      <section className="company-picker content-section">
        <div className="section-heading"><div><p className="section-kicker">Your research library</p><h2>Saved companies</h2></div><span className="context-note">{companies.length} saved</span></div>
        {companies.length ? <div className="company-list">{companies.map((company) => <button className={company.id === selectedCompanyId ? 'company-option selected' : 'company-option'} key={company.id} onClick={() => onSelect(company.id)} type="button"><span>{company.displayName}</span><small>{company.complete ? 'Required research complete' : 'Research incomplete'}</small></button>)}</div> : <div className="empty-state"><p>Add an interview to create a company workspace.</p></div>}
      </section>
      <CompanyWorkspace error={error} loading={loading} onSaveCompany={onSaveCompany} onSaveRole={onSaveRole} saving={saving} workspace={workspace} />
    </div>
  )
}

function Dashboard({ categoryProgress, interviews, needsPractice, onManageInterviews, onOpenResearch, onStartPractice, onToggleMilestone, readiness, readinessError, readinessLoading, researchReminder }) {
  const nextInterview = interviews[0]

  return (
    <div className="page-grid dashboard">
      <section className="page-intro">
        <p className="section-kicker">Your dashboard</p>
        <h2>Focus your next practice session.</h2>
        <p>Start with the interview coming up soonest, then use the recommendations to choose what deserves attention.</p>
      </section>

      {researchReminder && (
        <section className="research-reminder content-section" role="status">
          <div><p className="section-kicker">Research reminder</p><h2>Prepare for {researchReminder.roleName} at {researchReminder.companyName}.</h2><p>{researchReminder.missing.join(', ')} still need attention.</p></div>
          <button className="secondary-button" onClick={() => onOpenResearch(researchReminder.companyId)} type="button">Open company research</button>
        </section>
      )}

      {nextInterview && (
        <ReadinessPanel
          error={readinessError}
          loading={readinessLoading}
          onToggleMilestone={onToggleMilestone}
          readiness={readiness}
        />
      )}

      <section aria-labelledby="upcoming-heading" className="content-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Schedule</p>
            <h2 id="upcoming-heading">Upcoming interviews</h2>
          </div>
          <button className="secondary-button" onClick={onManageInterviews} type="button">Manage interviews</button>
        </div>
        {interviews.length ? (
          <div className="card-grid interview-cards">
            {interviews.map((interview) => (
              <article className="card interview-card" key={interview.id}>
                <p className="card-meta">{displayDate(interview.dateTime)}</p>
                <h3>{interview.company}</h3>
                <p>{interview.role}</p>
                <span className="tag">{interview.interviewType}</span>
                <button className="primary-button" onClick={() => onStartPractice(interview.id)} type="button">Start practice</button>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState message="Add an interview to get a tailored practice plan." action="Add an interview" onAction={onManageInterviews} />
        )}
      </section>

      <section aria-labelledby="practice-heading" className="content-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Recommended next</p>
            <h2 id="practice-heading">Questions needing practice</h2>
          </div>
          {nextInterview && <span className="context-note">For {nextInterview.company}</span>}
        </div>
        {needsPractice.length ? (
          <div className="card-grid practice-cards">
            {needsPractice.map((question) => (
              <article className="card practice-card" key={question.id}>
                <span className="tag">{progressLabel(question.category)}</span>
                <h3>{question.prompt}</h3>
                {question.reasons.length > 0 && (
                  <ul className="reason-list" aria-label="Why this needs practice">
                    {question.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState message="Your recommendations will appear once you have an upcoming interview." />
        )}
      </section>

      <section aria-labelledby="progress-heading" className="content-section progress-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Practice coverage</p>
            <h2 id="progress-heading">Category progress</h2>
          </div>
        </div>
        <div className="progress-list">
          {categoryProgress.map((progress) => {
            const percent = progress.total ? Math.round((progress.practiced / progress.total) * 100) : 0
            return (
              <div className="progress-row" key={progress.category}>
                <div className="progress-heading"><span>{progressLabel(progress.category)}</span><span>{progress.practiced} of {progress.total}</span></div>
                <div aria-label={`${progressLabel(progress.category)}: ${progress.practiced} of ${progress.total} practiced`} aria-valuemax={progress.total} aria-valuemin="0" aria-valuenow={progress.practiced} className="progress-track" role="progressbar">
                  <span style={{ width: `${percent}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function InterviewManager({ editingId, form, formError, interviews, onCancel, onChange, onDelete, onEdit, onSubmit, saving }) {
  return (
    <div className="page-grid manager">
      <section className="page-intro">
        <p className="section-kicker">Interview manager</p>
        <h2>{editingId ? 'Update an interview.' : 'Add your next interview.'}</h2>
        <p>Include enough detail for the app to choose the most relevant questions when you practice.</p>
      </section>

      <section className="form-panel" aria-labelledby="interview-form-heading">
        <h2 id="interview-form-heading">{editingId ? 'Edit interview' : 'New interview'}</h2>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <label>Company<input name="company" onChange={onChange} required value={form.company} /></label>
            <label>Role<input name="role" onChange={onChange} required value={form.role} /></label>
            <label>Interview type
              <select name="interviewType" onChange={onChange} required value={form.interviewType}>
                {interviewTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label>Date and time<input name="dateTime" onChange={onChange} required type="datetime-local" value={form.dateTime} /></label>
            <label className="wide-field">Job description<textarea name="jobDescription" onChange={onChange} rows="4" value={form.jobDescription} /></label>
            <label className="wide-field">Personal notes<textarea name="notes" onChange={onChange} rows="3" value={form.notes} /></label>
          </div>
          <div className="form-actions">
            <button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add interview'}</button>
            {editingId && <button className="secondary-button" disabled={saving} onClick={onCancel} type="button">Cancel</button>}
          </div>
        </form>
      </section>

      <section aria-labelledby="saved-interviews-heading" className="content-section">
        <div className="section-heading"><div><p className="section-kicker">Your schedule</p><h2 id="saved-interviews-heading">Saved interviews</h2></div></div>
        {interviews.length ? (
          <div className="interview-list">
            {interviews.map((interview) => (
              <article className="list-card" key={interview.id}>
                <div><p className="card-meta">{displayDate(interview.dateTime)} · {interview.interviewType}</p><h3>{interview.company}</h3><p>{interview.role}</p></div>
                <div className="card-actions">
                  <button className="secondary-button" onClick={() => onEdit(interview)} type="button">Edit</button>
                  <button className="danger-button" onClick={() => onDelete(interview)} type="button">Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : <EmptyState message="No interviews saved yet." />}
      </section>
    </div>
  )
}

function QuestionLibrary({ categoryFilter, editingId, form, formError, onCancel, onCategoryFilterChange, onChange, onDelete, onEdit, onSearchChange, onSubmit, questions, saving, search }) {
  const visibleQuestions = questions.filter((question) => {
    const matchesCategory = categoryFilter === 'all' || question.category === categoryFilter
    const matchesSearch = question.prompt.toLowerCase().includes(search.trim().toLowerCase())
    return matchesCategory && matchesSearch
  })

  return (
    <div className="page-grid question-library">
      <section className="page-intro">
        <p className="section-kicker">Question library</p>
        <h2>Build a useful practice bank.</h2>
        <p>Starter questions are always available. Add custom questions for the situations you expect to discuss.</p>
      </section>

      <section className="form-panel" aria-labelledby="question-form-heading">
        <h2 id="question-form-heading">{editingId ? 'Edit custom question' : 'Add a custom question'}</h2>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <label className="wide-field" htmlFor="question-prompt">Question prompt
              <textarea id="question-prompt" name="prompt" onChange={onChange} placeholder="What would you like to practice?" required rows="3" value={form.prompt} />
            </label>
            <label htmlFor="question-category">Category
              <select id="question-category" name="category" onChange={onChange} value={form.category}>
                {questionCategories.map((category) => <option key={category} value={category}>{progressLabel(category)}</option>)}
              </select>
            </label>
          </div>
          <div className="form-actions">
            <button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : editingId ? 'Save question' : 'Add question'}</button>
            {editingId && <button className="secondary-button" disabled={saving} onClick={onCancel} type="button">Cancel</button>}
          </div>
        </form>
      </section>

      <section aria-labelledby="library-heading" className="content-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Browse</p>
            <h2 id="library-heading">All questions</h2>
          </div>
          <span className="context-note">{visibleQuestions.length} shown</span>
        </div>
        <div className="library-filters" role="search">
          <label htmlFor="question-search">Search prompts
            <input id="question-search" onChange={(event) => onSearchChange(event.target.value)} placeholder="Search questions" type="search" value={search} />
          </label>
          <label htmlFor="category-filter">Filter by category
            <select id="category-filter" onChange={(event) => onCategoryFilterChange(event.target.value)} value={categoryFilter}>
              <option value="all">All categories</option>
              {questionCategories.map((category) => <option key={category} value={category}>{progressLabel(category)}</option>)}
            </select>
          </label>
        </div>
        {visibleQuestions.length ? (
          <div className="question-list">
            {visibleQuestions.map((question) => (
              <article className="list-card question-card" key={question.id}>
                <div>
                  <div className="tag-row"><span className="tag">{progressLabel(question.category)}</span><span className={question.source === 'starter' ? 'source-label starter-label' : 'source-label custom-label'}>{question.source === 'starter' ? 'Starter' : 'Custom'}</span></div>
                  <h3>{question.prompt}</h3>
                </div>
                {question.source === 'custom' && (
                  <div className="card-actions" aria-label={`Actions for ${question.prompt}`}>
                    <button className="secondary-button" onClick={() => onEdit(question)} type="button">Edit</button>
                    <button className="danger-button" onClick={() => onDelete(question)} type="button">Delete</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : <EmptyState message="No questions match those filters." />}
      </section>
    </div>
  )
}

function PracticeView({ answer, complete, confidence, error, interview, loading, onAnswerChange, onChooseConfidence, onDone, onNext, onRetry, onSaveQuality, onSubmit, question, qualityReview, qualityReviewError, qualityReviewSaving, recommendationError, saving }) {
  if (!interview) {
    return <EmptyState message="Choose an upcoming interview from the dashboard to begin tailored practice." />
  }

  if (loading) {
    return <section aria-live="polite" className="loading-state"><span className="loading-dot" aria-hidden="true" />Finding your next question…</section>
  }

  if (recommendationError) {
    return (
      <section aria-labelledby="recommendation-error-heading" className="practice-complete">
        <p className="section-kicker">Recommendations unavailable</p>
        <h2 id="recommendation-error-heading">We could not load a practice question.</h2>
        <p>{recommendationError}</p>
        <div className="form-actions">
          <button className="primary-button" onClick={onRetry} type="button">Try again</button>
        </div>
      </section>
    )
  }

  if (complete) {
    if (qualityReview) {
      return (
        <div className="page-grid practice-view">
          <section className="page-intro">
            <p className="section-kicker">Practice saved</p>
            <h2>Now review the answer itself.</h2>
            <p>Your confidence score is saved separately. Use the example and rubric to score answer quality.</p>
          </section>
          <AnswerQualityReview
            attempt={qualityReview.attempt}
            error={qualityReviewError}
            onSave={onSaveQuality}
            question={qualityReview.question}
            saving={qualityReviewSaving}
          />
        </div>
      )
    }
    return (
      <section aria-labelledby="practice-complete-heading" className="practice-complete">
        <p className="section-kicker">Practice saved</p>
        <h2 id="practice-complete-heading">Nice work—your answer is recorded.</h2>
        <p>Your dashboard progress and recommendations now reflect this practice attempt.</p>
        <div className="form-actions">
          <button className="primary-button" onClick={onNext} type="button">Practice another question</button>
          <button className="secondary-button" onClick={onDone} type="button">Return to dashboard</button>
        </div>
      </section>
    )
  }

  if (!question) {
    return <EmptyState message="There are no questions available for this interview yet. Add a custom question to begin practicing." />
  }

  return (
    <div className="page-grid practice-view">
      <section className="page-intro">
        <p className="section-kicker">Tailored practice</p>
        <h2>{interview.role} at {interview.company}</h2>
        <p>{displayDate(interview.dateTime)} · {interview.interviewType}</p>
      </section>

      <section aria-labelledby="recommended-question-heading" className="practice-panel">
        <div className="section-heading">
          <div>
            <p className="section-kicker">Recommended next</p>
            <h2 id="recommended-question-heading">{question.prompt}</h2>
          </div>
          <span className="tag">{progressLabel(question.category)}</span>
        </div>
        {question.reasons.length > 0 && (
          <div className="recommendation-reasons">
            <h3>Why this question</h3>
            <ul className="reason-list">
              {question.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </div>
        )}
        {question.bestConfidence !== null && (
          <p className="field-help">
            Latest confidence: {question.latestConfidence}/5. Best confidence recorded: {question.bestConfidence}/5.
          </p>
        )}

        <form onSubmit={onSubmit}>
          {error && <p className="form-error" role="alert">{error}</p>}
          <label htmlFor="practice-answer">Your answer
            <textarea aria-describedby="answer-help" aria-invalid={Boolean(error && !answer.trim())} id="practice-answer" onChange={onAnswerChange} placeholder="Write the answer you would give in an interview…" required rows="8" value={answer} />
          </label>
          <p className="field-help" id="answer-help">Aim for a clear, specific response you could say aloud.</p>
          <fieldset className="confidence-fieldset">
            <legend>How confident do you feel about this answer?</legend>
            <div className="confidence-buttons">
              {[1, 2, 3, 4, 5].map((value) => (
                <button aria-pressed={confidence === value} className={confidence === value ? 'confidence-choice selected' : 'confidence-choice'} key={value} onClick={() => onChooseConfidence(value)} type="button">
                  <span>{value}</span><span className="visually-hidden"> out of 5</span>
                </button>
              ))}
            </div>
            <p className="field-help">1 means you need more practice; 5 means you are ready to use this answer.</p>
          </fieldset>
          <div className="form-actions">
            <button className="primary-button" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save practice'}</button>
          </div>
        </form>
      </section>
    </div>
  )
}

function PracticeHistory({ attempts, error, interviews, loading, onRetry, questions }) {
  const interviewById = new Map(interviews.map((interview) => [interview.id, interview]))
  const questionById = new Map(questions.map((question) => [question.id, question]))

  return (
    <div className="page-grid practice-history">
      <section className="page-intro">
        <p className="section-kicker">Practice history</p>
        <h2>Review your recorded answers.</h2>
        <p>Each saved response includes the interview, question, confidence rating, and time it was recorded.</p>
      </section>

      {loading ? (
        <section aria-live="polite" className="loading-state"><span className="loading-dot" aria-hidden="true" />Loading your practice history…</section>
      ) : error ? (
        <section aria-labelledby="history-error-heading" className="practice-complete">
          <p className="section-kicker">History unavailable</p>
          <h2 id="history-error-heading">We could not load your practice history.</h2>
          <p>{error}</p>
          <div className="form-actions"><button className="primary-button" onClick={onRetry} type="button">Try again</button></div>
        </section>
      ) : attempts.length ? (
        <section aria-labelledby="history-list-heading" className="content-section">
          <div className="section-heading"><div><p className="section-kicker">Saved attempts</p><h2 id="history-list-heading">Your practice attempts</h2></div><span className="context-note">{attempts.length} recorded</span></div>
          <div className="question-list">
            {attempts.map((attempt) => {
              const interview = interviewById.get(attempt.interviewId)
              const question = questionById.get(attempt.questionId)
              return (
                <article className="list-card history-card" key={attempt.id}>
                  <div>
                    <p className="card-meta">{displayDate(attempt.createdAt)} · Confidence {attempt.confidence}/5</p>
                    <h3>{question?.prompt || 'Question no longer available'}</h3>
                    <p>{interview ? `${interview.role} at ${interview.company}` : 'Interview no longer available'}</p>
                    <p className="history-answer">{attempt.answer}</p>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ) : <EmptyState message="No practice attempts yet. Save an answer in the practice view to build your history." />}
    </div>
  )
}

function EmptyState({ action, message, onAction }) {
  return <div className="empty-state"><p>{message}</p>{action && <button className="secondary-button" onClick={onAction} type="button">{action}</button>}</div>
}

export default App
