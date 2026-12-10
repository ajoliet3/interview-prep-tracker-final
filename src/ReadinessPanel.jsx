import { formatScore, statusMessage } from './readiness'

export function ReadinessPanel({ readiness, loading, error, onToggleMilestone }) {
  if (loading) return <section className="readiness-panel"><p>Loading readiness plan…</p></section>
  if (error) return <section className="readiness-panel"><p className="form-error" role="alert">{error}</p></section>
  if (!readiness) return null

  const { milestones, quality, readiness: score } = readiness
  return (
    <section aria-labelledby="readiness-heading" className="content-section readiness-panel">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Preparation plan</p>
          <h2 id="readiness-heading">Interview readiness</h2>
        </div>
        <span className="score-badge">{formatScore(score.readinessPercentage)}</span>
      </div>
      <p className="context-note">{statusMessage(score.status)}</p>
      <div className="readiness-summary">
        <div><strong>{formatScore(score.milestonePercentage)}</strong><span>Milestones</span></div>
        <div><strong>{formatScore(score.answerQualityPercentage)}</strong><span>Answer quality</span></div>
        <div><strong>{quality.reviewedCount}</strong><span>Reviewed answers</span></div>
      </div>
      <div className="milestone-list">
        {milestones.map((milestone) => (
          <label className="milestone-row" key={milestone.id}>
            <input
              checked={milestone.completed}
              onChange={(event) => onToggleMilestone(milestone.id, event.target.checked)}
              type="checkbox"
            />
            <span>{milestone.title}</span>
          </label>
        ))}
      </div>
    </section>
  )
}
