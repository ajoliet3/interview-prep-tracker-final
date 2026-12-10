# Interview Readiness Plan and Answer Quality Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add interview-specific preparation milestones, example-answer benchmarks, rubric-based answer-quality reviews, and a readiness estimate that remains separate from confidence.

**Architecture:** Extend the existing SQLite schema with backward-compatible readiness data. Keep scoring calculations in a focused server module, expose readiness and milestone endpoints through the existing authenticated API, and keep the existing practice-attempt flow while adding a separate quality-review step. Add focused React components for the readiness panel and rubric review rather than making the existing page components own the scoring rules.

**Tech Stack:** React 19, Vite, Express 5, SQLite through better-sqlite3, Vitest, existing CSS modules-by-convention in `src/App.css`.

**Spec:** `docs/superpowers/specs/2026-12-10-interview-readiness-design.md`

## Global Constraints

- Confidence remains a separate 1–5 self-report and never contributes to Answer Quality.
- Answer Quality uses five visible criteria, each scored from 0 to 2, for a total out of 10.
- Readiness is an estimate, not a prediction of hiring or interview outcomes.
- Existing interviews, questions, practice attempts, authentication, restart persistence, and API behavior must continue to work.
- No external AI service, API key, or transmission of interview answers outside the application is allowed.
- Every implementation task ends with targeted tests and its own commit; the spec and this plan are already committed before implementation begins.

## File Map

- Modify `server/db.js`: backward-compatible schema additions, starter examples, milestone persistence, practice-quality persistence, and query functions.
- Create `server/readiness.js`: pure milestone, rubric, and combined-readiness calculations.
- Modify `server/app.js`: validate new inputs and expose authenticated readiness, milestone, example-answer, and quality-review endpoints.
- Modify `src/api.js`: call the new authenticated endpoints.
- Create `src/readiness.js`: shared labels, criterion definitions, and display helpers for the React UI.
- Create `src/ReadinessPanel.jsx`: milestone checklist, answer-quality summary, and incomplete-state messaging.
- Create `src/AnswerQualityReview.jsx`: side-by-side answer/example review with five 0–2 controls.
- Modify `src/App.jsx`: load readiness data, show the panel, and connect post-practice review without changing confidence behavior.
- Modify `src/App.css`: layout, score cards, rubric controls, and accessible focus/disabled states.
- Modify `tests/api.test.js`: authenticated API coverage for examples, milestones, quality review, and readiness responses.
- Create `tests/readiness.test.js`: pure scoring and incomplete-state tests.
- Modify `tests/restart.test.js`: prove milestones and quality scores survive a server restart through the HTTP API.

### Task 1: Add backward-compatible readiness data and pure scoring

**Files:**
- Modify: `server/db.js`
- Create: `server/readiness.js`
- Create: `tests/readiness.test.js`

**Interfaces:**
- `createInterview(db, interview)` creates five milestones with stable positions and blank example-answer data remains valid for custom questions.
- `listInterviewMilestones(db, interviewId)` returns `{ id, interviewId, title, completed, position }[]` ordered by `position`.
- `setInterviewMilestone(db, interviewId, milestoneId, completed)` returns the updated milestone or `undefined`.
- `listQuestionExamples(db)` and question queries return `exampleAnswer`.
- `updatePracticeQuality(db, attemptId, quality)` accepts five integer fields from 0 through 2 and returns the updated attempt.
- `calculateAnswerQuality(attempts)` returns `{ reviewedCount, averageScore, percentage }`, where unreviewed attempts are excluded.
- `calculateReadiness(milestones, quality)` returns `{ milestonePercentage, answerQualityPercentage, readinessPercentage, status }` and uses `status: 'not-started'`, `'in-progress'`, or `'readying'` to explain incomplete data.

- [ ] **Step 1: Write failing pure scoring tests.** Add cases for all-zero, all-ten, mixed averages, unreviewed attempts, no milestones, milestone percentage, and readiness with one or both components missing.
- [ ] **Step 2: Run the focused test.** Run `npm test -- tests/readiness.test.js`; verify the new exports are missing or the assertions fail.
- [ ] **Step 3: Add the schema and migration logic.** Add `example_answer` to questions, nullable `direct_answer`, `specific_example`, `ownership`, `result`, and `clarity` columns to practice attempts, and an `interview_milestones` table. For existing databases, inspect `PRAGMA table_info` before issuing each `ALTER TABLE` so deployment data remains readable.
- [ ] **Step 4: Add starter examples and milestone creation.** Seed a concrete example answer for each starter question. When an interview is created, insert the five default milestones in order; when reading an older interview, create missing defaults idempotently.
- [ ] **Step 5: Implement the pure scoring functions.** Keep all arithmetic in `server/readiness.js`, exclude attempts whose five rubric fields are not all integers, and return explicit null/empty values for unscored answer quality.
- [ ] **Step 6: Run focused tests.** Run `npm test -- tests/readiness.test.js`; all scoring and incomplete-state tests must pass.
- [ ] **Step 7: Commit the data and scoring foundation.** Run `git add server/db.js server/readiness.js tests/readiness.test.js && git commit -m "Add interview readiness data model"`.

### Task 2: Expose authenticated readiness APIs

**Files:**
- Modify: `server/app.js`
- Modify: `tests/api.test.js`

**Interfaces:**
- `GET /api/questions` includes `exampleAnswer`.
- `POST /api/questions` and `PUT /api/questions/:id` accept optional `exampleAnswer` for custom questions.
- `GET /api/interviews/:id/readiness` returns `{ interview, milestones, quality, readiness }`.
- `PATCH /api/interviews/:interviewId/milestones/:milestoneId` accepts `{ completed: boolean }`.
- `PATCH /api/practice-attempts/:id/quality` accepts the five rubric fields and returns the updated attempt.

- [ ] **Step 1: Add failing API tests.** Test starter examples, optional custom examples, readiness for a new interview, milestone toggling, valid quality review, rejection of out-of-range/non-integer scores, and rejection of unknown resources.
- [ ] **Step 2: Run the focused API tests.** Run `npm test -- tests/api.test.js`; verify the new routes and fields fail before implementation.
- [ ] **Step 3: Add strict request validation.** Reuse `resourceId`, `requiredString`, and `apiError`; require a boolean for milestone completion and exactly five integer rubric values in the range 0–2.
- [ ] **Step 4: Add the routes.** Protect all new routes with the existing `/api` password middleware, ensure the interview and attempt belong to existing records, and build readiness from current milestones plus attempts.
- [ ] **Step 5: Run API tests.** Run `npm test -- tests/api.test.js`; all old and new API tests must pass.
- [ ] **Step 6: Commit the API boundary.** Run `git add server/app.js tests/api.test.js && git commit -m "Expose interview readiness APIs"`.

### Task 3: Add the client API and focused readiness UI components

**Files:**
- Modify: `src/api.js`
- Create: `src/readiness.js`
- Create: `src/ReadinessPanel.jsx`
- Create: `src/AnswerQualityReview.jsx`
- Modify: `src/App.css`

**Interfaces:**
- `getInterviewReadiness(interviewId)` returns the readiness response from the server.
- `updateMilestone(interviewId, milestoneId, completed)` returns the updated milestone.
- `updatePracticeQuality(attemptId, quality)` returns the updated attempt.
- `ReadinessPanel` accepts `{ readiness, onToggleMilestone, loading, error }`.
- `AnswerQualityReview` accepts `{ attempt, question, onSave, saving, error }` and reports five 0–2 values.

- [ ] **Step 1: Add display-level tests where practical.** Add pure tests in `tests/readiness.test.js` for labels, percentage formatting, and the review’s complete/incomplete state data shape.
- [ ] **Step 2: Add API client functions.** Use the existing `request` and `jsonRequest` helpers so the stored app password is sent consistently.
- [ ] **Step 3: Implement `ReadinessPanel`.** Render milestone checkboxes with accessible labels, a progress summary, answer-quality status, readiness status, and explanations when quality or milestones are missing.
- [ ] **Step 4: Implement `AnswerQualityReview`.** Show the saved answer and the question’s example answer when present; render five labeled 0–2 controls; do not render confidence as one of the rubric criteria.
- [ ] **Step 5: Add CSS.** Add responsive two-column answer comparison, score cards, milestone rows, and visible keyboard focus styles while preserving the current visual language.
- [ ] **Step 6: Run tests and build.** Run `npm test -- tests/readiness.test.js` and `npm run build`; verify the components compile before connecting them to page state.
- [ ] **Step 7: Commit the client components.** Run `git add src/api.js src/readiness.js src/ReadinessPanel.jsx src/AnswerQualityReview.jsx src/App.css tests/readiness.test.js && git commit -m "Build readiness review components"`.

### Task 4: Connect readiness to interview and practice flows

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/api.js`
- Modify: `src/App.css`

**Interfaces:**
- Interview selection loads the selected interview’s readiness response.
- Saving a practice attempt first preserves the existing answer/confidence behavior, then opens the quality review for the newly created attempt.
- Saving quality refreshes the interview readiness panel and dashboard without changing the stored confidence value.

- [ ] **Step 1: Add failing integration assertions.** Extend the client-facing testable flows or API tests to verify a saved attempt can be quality-reviewed and the dashboard response changes only after rubric scores are saved.
- [ ] **Step 2: Add readiness state.** Track selected interview readiness, readiness loading/error states, and the newly created attempt awaiting review; clear stale state when changing interviews.
- [ ] **Step 3: Add the readiness panel.** Show the panel on the dashboard for the next upcoming interview and in the interview manager for the selected interview; wire milestone toggles to the API.
- [ ] **Step 4: Add post-practice review.** After `createPracticeAttempt` succeeds, keep the existing confidence saved, fetch the new attempt/question data, and show `AnswerQualityReview` before allowing the student to return to the next recommendation.
- [ ] **Step 5: Refresh summaries.** After a quality review or milestone toggle, reload readiness and dashboard data; show an incomplete-state message instead of a misleading zero when no answer has been reviewed.
- [ ] **Step 6: Run the full checks.** Run `npm test && npm run build`; manually exercise create interview, toggle milestone, practice answer, save confidence, review rubric, refresh, and restart behavior locally.
- [ ] **Step 7: Commit the integrated feature.** Run `git add src/App.jsx src/api.js src/App.css && git commit -m "Add interview readiness workflow"`.

### Task 5: Verify persistence, deployment, and round evidence

**Files:**
- Modify: `tests/restart.test.js`
- Modify: `README.md`

- [ ] **Step 1: Add the restart regression.** Through the HTTP API, create an interview, complete a milestone, create a practice attempt, save all five quality scores, stop the server, restart it against the same database, and assert the milestone, confidence, example answer, and quality scores remain.
- [ ] **Step 2: Run the regression and full suite.** Run `npm test && npm run build`; all tests must pass.
- [ ] **Step 3: Verify the deployed site.** Push the implementation, wait for Render, open the public site anonymously, unlock it with the Render password, and exercise both milestone and rubric flows.
- [ ] **Step 4: Update the deployed README after the round is recorded.** Add the exact Round 1 title from `ROUNDS.md`, explain the readiness milestones and Answer Quality review, and name the dashboard/practice locations where a visitor can find them.
- [ ] **Step 5: Commit and push the verification documentation.** Run `git add tests/restart.test.js README.md && git commit -m "Document interview readiness round" && git push origin main`.

## Self-Review

- The spec’s milestone checklist is covered by Tasks 1, 3, and 4.
- Example answers and the distinction from confidence are covered by Tasks 1–4.
- Persistence is covered by Tasks 1 and 5, including an HTTP restart regression.
- Incomplete-state behavior and the readiness formula are covered by Tasks 1, 2, and 3.
- Existing API/authentication behavior is protected by the original suite and Task 2’s regression tests.
- The public deployment and deployed README are covered by Task 5; deployment itself is verification and not a second round.
- No TODO, TBD, or unspecified implementation step remains.
