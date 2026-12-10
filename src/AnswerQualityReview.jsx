import { useState } from 'react'
import { QUALITY_CRITERIA } from './readiness'

const emptyQuality = Object.fromEntries(QUALITY_CRITERIA.map(({ key }) => [key, null]))

export function AnswerQualityReview({ attempt, question, onSave, saving, error }) {
  const [quality, setQuality] = useState(() => QUALITY_CRITERIA.reduce((values, { key }) => ({
    ...values,
    [key]: attempt?.[key] ?? null,
  }), emptyQuality))

  function choose(key, value) {
    setQuality((current) => ({ ...current, [key]: value }))
  }

  const complete = QUALITY_CRITERIA.every(({ key }) => quality[key] !== null)
  return (
    <section aria-labelledby="quality-heading" className="content-section quality-review">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Answer review</p>
          <h2 id="quality-heading">How would this answer perform?</h2>
        </div>
        <span className="context-note">Confidence stays separate</span>
      </div>
      <div className="answer-comparison">
        <article className="answer-card"><h3>Your answer</h3><p>{attempt.answer}</p></article>
        <article className="answer-card example-card">
          <h3>Example strong answer</h3>
          <p>{question?.exampleAnswer || 'No example answer was added for this custom question. Use the rubric as your benchmark.'}</p>
        </article>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="quality-criteria">
        {QUALITY_CRITERIA.map(({ key, label }) => (
          <fieldset key={key}>
            <legend>{label}</legend>
            <div className="quality-options">
              {[0, 1, 2].map((value) => (
                <button
                  aria-pressed={quality[key] === value}
                  className={quality[key] === value ? 'quality-choice selected' : 'quality-choice'}
                  key={value}
                  onClick={() => choose(key, value)}
                  type="button"
                >{value}</button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button className="primary-button" disabled={!complete || saving} onClick={() => onSave(quality)} type="button">
        {saving ? 'Saving review…' : 'Save answer-quality review'}
      </button>
    </section>
  )
}
