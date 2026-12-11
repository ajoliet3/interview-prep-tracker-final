# Company Research Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add reusable company workspaces, separate role research, automatic interview associations, and dashboard prompts for incomplete research.

**Architecture:** Add normalized company and role-research records to SQLite and associate every interview with both. Keep shared and role-specific research behind authenticated API routes, expose one workspace-shaped response to the client, and add a Companies view plus a focused dashboard reminder. Existing interview fields remain the source of display names and existing readiness/practice behavior remains unchanged.

**Tech Stack:** React 19, Vite, Express 5, SQLite through better-sqlite3, Vitest, existing CSS in `src/App.css`.

**Spec:** `docs/superpowers/specs/2026-12-11-company-research-design.md`

## Global Constraints

- Company matching trims whitespace and compares names case-insensitively.
- Shared facts, talking points, and questions are stored at the company level.
- Requirements, talking points, and questions are stored separately for each role at that company.
- Deleting interviews never deletes company or role research.
- No external company-data service or API key is added.
- Existing readiness, practice, authentication, restart, and interview behavior must continue to work.
- The spec and this plan are committed before implementation; each implementation task ends with tests and its own commit.

## File Map

- Modify `server/db.js`: company/role tables, interview associations, normalization, migrations, and research queries.
- Create `server/research.js`: normalization and research-completion helpers.
- Modify `server/app.js`: interview association updates, company workspace routes, and validation.
- Modify `server/recommendations.js`: include the next interview’s research reminder in dashboard data.
- Modify `src/api.js`: company workspace and research update calls.
- Create `src/CompanyWorkspace.jsx`: shared company and role research editor plus associated interviews.
- Create `src/companies.js`: labels and research-completion display helpers.
- Modify `src/App.jsx`: Companies navigation, workspace state, interview links, and dashboard reminder.
- Modify `src/App.css`: workspace layout, research fields, reminder card, and responsive states.
- Modify `tests/api.test.js`: normalization, reuse, workspace editing, and deletion behavior.
- Create `tests/research.test.js`: pure normalization and completeness tests.
- Modify `tests/restart.test.js`: company and role research persistence through a real server restart.
- Modify `README.md`: add the exact Round 2 title and explain where the workspace is.

### Task 1: Add normalized company and role research data

**Files:**
- Modify: `server/db.js`
- Create: `server/research.js`
- Create: `tests/research.test.js`

**Interfaces:**
- `normalizeCompanyName(value)` returns a trimmed, case-folded key.
- `normalizeRoleName(value)` returns a trimmed, case-folded key.
- `researchCompletion(company, role)` returns `{ companyComplete, roleComplete, missing }`.
- `ensureCompanyResearch(db, companyName, roleName)` returns `{ company, role }`, creating or reusing records.
- `getCompanyWorkspace(db, companyId)` returns shared research, roles, and associated interviews.
- `updateCompanyResearch(db, companyId, values)` updates shared facts, talking points, and questions.
- `updateRoleResearch(db, companyId, roleId, values)` updates the role-specific fields.

- [ ] **Step 1: Write failing pure-helper tests.** Cover whitespace/case normalization, distinct roles under one company, complete/incomplete research, and exact missing-field labels.
- [ ] **Step 2: Run the focused test.** Run `npm test -- tests/research.test.js`; verify the new module is missing or assertions fail.
- [ ] **Step 3: Add the schema.** Create `companies` and `role_research` tables with normalized unique keys, shared/role research fields, timestamps, and foreign keys. Add nullable `company_id` and `role_research_id` columns to interviews with guarded migrations for existing databases.
- [ ] **Step 4: Implement normalization and association.** Make `ensureCompanyResearch` reuse a company by normalized name and reuse a role by normalized role name within that company. Preserve the first display name and interview display fields.
- [ ] **Step 5: Add workspace and update queries.** Return shared research, roles, and associated interviews in stable order; update only the requested record and preserve saved text.
- [ ] **Step 6: Wire interview creation and legacy association.** New interviews must call `ensureCompanyResearch`; existing interviews must be lazily associated when read so old deployed data gains a workspace without being discarded.
- [ ] **Step 7: Run focused and existing tests.** Run `npm test -- tests/research.test.js tests/api.test.js`; all old API behavior must pass.
- [ ] **Step 8: Commit the data foundation.** Run `git add server/db.js server/research.js tests/research.test.js && git commit -m "Add company research data model"`.

### Task 2: Expose company workspace APIs and dashboard research status

**Files:**
- Modify: `server/app.js`
- Modify: `server/recommendations.js`
- Modify: `tests/api.test.js`

**Interfaces:**
- `GET /api/companies` returns company summaries with completion and role counts.
- `GET /api/companies/:id` returns the workspace from `getCompanyWorkspace`.
- `PUT /api/companies/:id` accepts `{ facts, talkingPoints, questionsToAsk }`.
- `PUT /api/companies/:companyId/roles/:roleId` accepts `{ requirements, talkingPoints, questionsToAsk }`.
- `GET /api/dashboard` includes `researchReminder` for the earliest upcoming interview, with `companyId`, `roleId`, and `missing` or `null` when complete.

- [ ] **Step 1: Add failing API tests.** Test two differently capitalized interviews reusing one company, two roles remaining separate, workspace updates, company listing, dashboard missing fields, and a deleted interview leaving research available.
- [ ] **Step 2: Run the focused API tests.** Run `npm test -- tests/api.test.js`; verify the new routes and dashboard field fail.
- [ ] **Step 3: Add research validation.** Require string values for all research fields, allow empty strings for incomplete research, and return 400 for malformed IDs or non-string values.
- [ ] **Step 4: Add authenticated routes.** Use the existing `/api` password middleware, return 404 for unknown companies/roles, and return the updated workspace records.
- [ ] **Step 5: Add dashboard reminder calculation.** For the earliest upcoming interview, attach the company/role completion result and preserve existing recommendation and category-progress fields.
- [ ] **Step 6: Run API tests.** Run `npm test -- tests/api.test.js`; all old and new tests must pass.
- [ ] **Step 7: Commit the API boundary.** Run `git add server/app.js server/recommendations.js tests/api.test.js && git commit -m "Expose company research APIs"`.

### Task 3: Add client API and Companies workspace UI

**Files:**
- Modify: `src/api.js`
- Create: `src/companies.js`
- Create: `src/CompanyWorkspace.jsx`
- Modify: `src/App.jsx`
- Modify: `src/App.css`

**Interfaces:**
- `listCompanies()` returns company summaries.
- `getCompanyWorkspace(companyId)` returns shared research, role records, and associated interviews.
- `updateCompanyResearch(companyId, values)` and `updateRoleResearch(companyId, roleId, values)` return updated records.
- `CompanyWorkspace` accepts a workspace, selected role, loading/error state, and save callbacks.

- [ ] **Step 1: Add client helpers.** Use the existing request helpers so the stored password is included.
- [ ] **Step 2: Implement the workspace.** Render company facts, general talking points, general questions, associated interviews, a role selector, and role-specific requirements/talking points/questions. Use explicit “incomplete research” messaging rather than a numeric quality score.
- [ ] **Step 3: Implement Companies navigation.** Add `companies` to the main navigation, load the list, select a company, and refresh the workspace after saves.
- [ ] **Step 4: Link interviews to research.** Add “Open company research” actions where an interview or dashboard reminder identifies a company and role.
- [ ] **Step 5: Add styles.** Create responsive workspace columns, role tabs/selectors, text areas, save states, empty states, and a visually distinct dashboard reminder consistent with the existing design.
- [ ] **Step 6: Build and run tests.** Run `npm run build && npm test`; the new UI must compile and existing behavior must pass.
- [ ] **Step 7: Commit the workspace UI.** Run `git add src/api.js src/companies.js src/CompanyWorkspace.jsx src/App.jsx src/App.css && git commit -m "Add company research workspace"`.

### Task 4: Prove persistence and complete Round 2 evidence

**Files:**
- Modify: `tests/restart.test.js`
- Modify: `README.md`

- [ ] **Step 1: Extend the restart regression.** Through HTTP, create interviews for one company and two roles, save shared and role-specific research, restart the server, and assert the company remains one profile with both role sections and all text intact.
- [ ] **Step 2: Run the full checks.** Run `npm test && npm run build`; all tests must pass.
- [ ] **Step 3: Verify the deployed site.** Push the implementation, wait for Render, open the live site, add two interviews for one company, fill shared and role research, and confirm the dashboard reminder disappears only when required fields are complete.
- [ ] **Step 4: Update the deployed README after Round 2 is recorded.** Add the exact Round 2 title from `ROUNDS.md`, describe the Companies page, shared/role research, and dashboard reminder, and name where a visitor can use them.
- [ ] **Step 5: Commit and push evidence documentation.** Run `git add tests/restart.test.js README.md && git commit -m "Document round 2 company research" && git push origin main`.

## Self-Review

- Normalized reuse and separate role sections are covered by Tasks 1 and 2.
- Shared and role-specific editing is covered by Tasks 2 and 3.
- Companies navigation and dashboard prompts are covered by Tasks 2 and 3.
- Delete behavior and restart persistence are covered by Tasks 2 and 4.
- Existing readiness and practice behavior is protected by the full regression suite in Tasks 2–4.
- Deployment and README evidence are covered by Task 4; deployment itself is not counted as a round.
- No unfinished placeholder or unspecified implementation step remains.
