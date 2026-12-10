# Interview Prep Tracker Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the Interview Prep Tracker on one Render web service with a persistent SQLite database, shared-password API protection, and deployment from `main` only after automated tests pass.

**Architecture:** Express will serve both the existing `/api` routes and the Vite production build from one public origin. Production configuration supplies the public bind address, persistent-disk database path, and shared password. GitHub Actions will test and build each change, then call a secret Render deploy hook only for a successful push to `main`.

**Tech Stack:** React 19, Vite 8, Node.js, Express 5, better-sqlite3, Vitest, GitHub Actions, Render web service and persistent disk

**Spec:** `docs/superpowers/specs/2026-10-08-interview-prep-tracker-deployment-design.md`

## Global Constraints

- Use one Render web service for the React frontend and Express backend.
- Keep SQLite; do not migrate to Postgres.
- Production receives a fresh database created and seeded by the application code.
- Store the production database only at the configured persistent-disk path.
- Store the shared password and deploy hook only in host secret settings.
- Never commit `.env` files, database files, passwords, tokens, or deploy-hook URLs.
- Every push to `main` must pass the test and build checks before deployment begins.
- Stop and report a missing production database path or password instead of silently using disposable defaults.

---

## File Structure

- `server/config.js` — validates and returns runtime host, port, database path, frontend build path, and password.
- `server/auth.js` — Express middleware that verifies the shared password header.
- `server/app.js` — mounts health/auth routes, protected API routes, static frontend files, and SPA fallback.
- `server/index.js` — starts the production server from validated runtime configuration.
- `src/password.js` — stores the entered password for the current browser tab.
- `src/api.js` — attaches the shared-password header and exposes a password-check request.
- `src/App.jsx` — displays the password gate before loading private application data.
- `src/App.css` — styles the password gate.
- `tests/config.test.js` — verifies production configuration rejects unsafe omissions.
- `tests/auth.test.js` — verifies API password protection and the public health route.
- `tests/production.test.js` — verifies static frontend serving and persistent database behavior.
- `src/password.test.js` — verifies browser-session password storage without real browser state.
- `.github/workflows/ps3-deploy.yml` — runs checks and triggers Render only after a successful `main` push.
- `DEPLOYMENT.md` — records the exact Render and GitHub settings and the live verification procedure.

---

### Task 1: Validate production runtime configuration

**Files:**
- Create: `server/config.js`
- Create: `tests/config.test.js`
- Modify: `server/index.js`
- Modify: `package.json`

**Interfaces:**
- Produces: `runtimeConfig(env, options) -> { host, port, databasePath, frontendPath, appPassword }`
- Produces: npm script `start:prod` that runs `node server/index.js`
- Consumes: `PORT`, `HOST`, `DATABASE_PATH`, `APP_PASSWORD`, and `NODE_ENV`

- [ ] **Step 1: Write failing configuration tests**

Create `tests/config.test.js`:

```js
import { describe, expect, it } from 'vitest'
import { runtimeConfig } from '../server/config.js'

describe('runtime configuration', () => {
  it('requires a persistent database path and password in production', () => {
    expect(() => runtimeConfig({ NODE_ENV: 'production', PORT: '10000' }))
      .toThrow('DATABASE_PATH is required in production')

    expect(() => runtimeConfig({
      NODE_ENV: 'production',
      PORT: '10000',
      DATABASE_PATH: '/var/data/interview-prep.db',
    })).toThrow('APP_PASSWORD is required in production')
  })

  it('uses public production networking and the configured persistent path', () => {
    expect(runtimeConfig({
      NODE_ENV: 'production',
      PORT: '10000',
      DATABASE_PATH: '/var/data/interview-prep.db',
      APP_PASSWORD: 'class-secret',
    })).toMatchObject({
      host: '0.0.0.0',
      port: 10000,
      databasePath: '/var/data/interview-prep.db',
      appPassword: 'class-secret',
    })
  })

  it('retains safe local defaults outside production', () => {
    expect(runtimeConfig({}, { projectRoot: '/project' })).toMatchObject({
      host: '127.0.0.1',
      port: 3001,
      databasePath: '/project/data/interview-prep.db',
      appPassword: '',
      frontendPath: '/project/dist',
    })
  })
})
```

- [ ] **Step 2: Run the new tests and verify the missing module failure**

Run: `npm test -- tests/config.test.js`

Expected: FAIL because `server/config.js` does not exist.

- [ ] **Step 3: Implement runtime configuration**

Create `server/config.js`:

```js
import { resolve } from 'node:path'

export function runtimeConfig(env = process.env, { projectRoot = process.cwd() } = {}) {
  const production = env.NODE_ENV === 'production'
  const databasePath = env.DATABASE_PATH || resolve(projectRoot, 'data/interview-prep.db')
  const appPassword = env.APP_PASSWORD || ''

  if (production && !env.DATABASE_PATH) {
    throw new Error('DATABASE_PATH is required in production')
  }
  if (production && !appPassword) {
    throw new Error('APP_PASSWORD is required in production')
  }

  return {
    host: env.HOST || (production ? '0.0.0.0' : '127.0.0.1'),
    port: Number(env.PORT) || 3001,
    databasePath,
    frontendPath: resolve(projectRoot, 'dist'),
    appPassword,
  }
}
```

Update `server/index.js` so `startServer` accepts `host`, `frontendPath`, and `appPassword`, and the executable entry point calls `runtimeConfig()`:

```js
import { runtimeConfig } from './config.js'

export function startServer({
  port = 3001,
  host = '127.0.0.1',
  databasePath,
  frontendPath,
  appPassword = '',
} = {}) {
  if (!databasePath) throw new Error('databasePath is required')
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true })
  const database = createDatabase(databasePath)
  const app = createApp({ db: database.db, frontendPath, appPassword })
  const server = app.listen(port, host, () => {
    console.log(`Interview Prep Tracker server listening on port ${server.address().port}`)
  })
  server.once('close', () => database.close())
  return server
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const server = startServer(runtimeConfig())
  // retain the existing SIGINT and SIGTERM shutdown handlers
}
```

Add this script to `package.json` without changing the local `start` and `dev` scripts:

```json
"start:prod": "NODE_ENV=production node server/index.js"
```

- [ ] **Step 4: Update existing startup tests for the explicit database path**

In `tests/scaffold.test.js`, retain the loopback assertion and pass the existing in-memory path:

```js
const server = startServer({ port: 0, host: '127.0.0.1', databasePath: ':memory:' })
```

In `tests/restart.test.js`, replace the test-only variable with the same `DATABASE_PATH` interface production uses:

```js
env: {
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(port),
  DATABASE_PATH: databasePath,
},
```

- [ ] **Step 5: Run focused and full tests**

Run: `npm test -- tests/config.test.js tests/scaffold.test.js tests/startup.test.js`

Expected: PASS.

Run: `npm test`

Expected: all existing tests PASS.

- [ ] **Step 6: Commit runtime configuration**

```bash
git add ps2-web-app/server/config.js ps2-web-app/server/index.js ps2-web-app/tests/config.test.js ps2-web-app/tests/scaffold.test.js ps2-web-app/tests/restart.test.js ps2-web-app/package.json
git commit -m "Add production runtime configuration"
```

---

### Task 2: Protect API data with the shared password

**Files:**
- Create: `server/auth.js`
- Create: `tests/auth.test.js`
- Modify: `server/app.js`

**Interfaces:**
- Consumes: `createApp({ db, frontendPath, appPassword })` from Task 1
- Produces: `requireAppPassword(expectedPassword)` Express middleware
- Produces: protected `GET /api/auth-check -> { authenticated: true }`
- Leaves: `GET /api/health` public for Render health checks

- [ ] **Step 1: Write failing authorization tests**

Create `tests/auth.test.js`:

```js
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { createDatabase } from '../server/db.js'

let database
let server
let baseUrl

beforeEach(async () => {
  database = createDatabase(':memory:')
  server = createApp({ db: database.db, appPassword: 'correct-horse' })
    .listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

afterEach(async () => {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  database.close()
})

describe('shared-password protection', () => {
  it('keeps the health route public', async () => {
    expect((await fetch(`${baseUrl}/api/health`)).status).toBe(200)
  })

  it('rejects missing and incorrect passwords', async () => {
    const missing = await fetch(`${baseUrl}/api/interviews`)
    expect(missing.status).toBe(401)
    expect(await missing.json()).toEqual({ error: 'Password required' })

    const incorrect = await fetch(`${baseUrl}/api/interviews`, {
      headers: { 'x-app-password': 'wrong' },
    })
    expect(incorrect.status).toBe(401)
    expect(await incorrect.json()).toEqual({ error: 'Incorrect password' })
  })

  it('accepts the configured password without revealing it', async () => {
    const response = await fetch(`${baseUrl}/api/auth-check`, {
      headers: { 'x-app-password': 'correct-horse' },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ authenticated: true })
  })
})
```

- [ ] **Step 2: Run the authorization test and verify failure**

Run: `npm test -- tests/auth.test.js`

Expected: FAIL because API routes currently accept requests without a password.

- [ ] **Step 3: Implement password middleware**

Create `server/auth.js`:

```js
export function requireAppPassword(expectedPassword) {
  return (request, _response, next) => {
    if (!expectedPassword) return next()
    const suppliedPassword = request.get('x-app-password')
    if (!suppliedPassword) {
      const error = new Error('Password required')
      error.status = 401
      return next(error)
    }
    if (suppliedPassword !== expectedPassword) {
      const error = new Error('Incorrect password')
      error.status = 401
      return next(error)
    }
    return next()
  }
}
```

Update `server/app.js`:

```js
import { requireAppPassword } from './auth.js'

export function createApp(databaseOrOptions = {}) {
  const options = databaseOrOptions?.db ? databaseOrOptions : { db: databaseOrOptions }
  const { db, frontendPath, appPassword = '' } = options
  const app = express()

  app.use(express.json())
  app.locals.db = db
  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.use('/api', requireAppPassword(appPassword))
  app.get('/api/auth-check', (_request, response) => {
    response.json({ authenticated: true })
  })

  // retain all existing API routes after this point
```

Keep the existing error middleware last so password errors use the same JSON shape.

- [ ] **Step 4: Update existing API tests to use the new options shape without enabling protection**

In `tests/api.test.js`, change:

```js
server = createApp(database.db).listen(0, '127.0.0.1')
```

to:

```js
server = createApp({ db: database.db }).listen(0, '127.0.0.1')
```

No password is supplied in these unit tests, so existing route-behavior tests remain focused on validation and persistence.

- [ ] **Step 5: Run authorization and API tests**

Run: `npm test -- tests/auth.test.js tests/api.test.js`

Expected: PASS.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 6: Commit API protection**

```bash
git add ps2-web-app/server/auth.js ps2-web-app/server/app.js ps2-web-app/tests/auth.test.js ps2-web-app/tests/api.test.js
git commit -m "Protect the deployed API with a shared password"
```

---

### Task 3: Serve the React production build from Express

**Files:**
- Modify: `server/app.js`
- Create: `tests/production.test.js`
- Modify: `server/index.js`

**Interfaces:**
- Consumes: `frontendPath` from `runtimeConfig()`
- Produces: static asset responses and `index.html` fallback for non-API browser routes
- Preserves: JSON 404/error behavior for `/api` requests

- [ ] **Step 1: Write failing production-serving tests**

Create `tests/production.test.js`:

```js
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app.js'
import { createDatabase } from '../server/db.js'

const temporaryDirectories = []

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {
    recursive: true,
    force: true,
  })))
})

describe('production frontend serving', () => {
  it('serves built files and sends index.html for browser routes', async () => {
    const frontendPath = await mkdtemp(join(tmpdir(), 'interview-prep-dist-'))
    temporaryDirectories.push(frontendPath)
    await writeFile(join(frontendPath, 'index.html'), '<main>production app</main>')
    await writeFile(join(frontendPath, 'asset.txt'), 'built asset')
    const database = createDatabase(':memory:')
    const server = createApp({ db: database.db, frontendPath }).listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const baseUrl = `http://127.0.0.1:${server.address().port}`

    expect(await (await fetch(`${baseUrl}/asset.txt`)).text()).toBe('built asset')
    expect(await (await fetch(`${baseUrl}/interviews`)).text()).toContain('production app')

    await new Promise((resolve) => server.close(resolve))
    database.close()
  })
})
```

- [ ] **Step 2: Run the production test and verify failure**

Run: `npm test -- tests/production.test.js`

Expected: FAIL because Express does not serve the Vite build.

- [ ] **Step 3: Mount static files and the SPA fallback**

In `server/app.js`, import filesystem and path helpers:

```js
import { existsSync } from 'node:fs'
import { join } from 'node:path'
```

After all `/api` routes and before the error middleware, add:

```js
if (frontendPath && existsSync(frontendPath)) {
  app.use(express.static(frontendPath))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/')) return next()
    return response.sendFile(join(frontendPath, 'index.html'))
  })
}
```

Do not add a catch-all that converts unknown `/api` routes into HTML.

- [ ] **Step 4: Run focused and full tests**

Run: `npm test -- tests/production.test.js tests/auth.test.js tests/api.test.js`

Expected: PASS.

Run: `npm run build`

Expected: Vite creates `dist/` successfully.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 5: Commit production frontend serving**

```bash
git add ps2-web-app/server/app.js ps2-web-app/tests/production.test.js
git commit -m "Serve the production frontend from Express"
```

---

### Task 4: Add the browser password gate

**Files:**
- Create: `src/password.js`
- Create: `src/password.test.js`
- Modify: `src/api.js`
- Modify: `src/App.jsx`
- Modify: `src/App.css`

**Interfaces:**
- Produces: `readPassword(storage)`, `savePassword(password, storage)`, and `clearPassword(storage)`
- Produces: `checkPassword(password) -> Promise<{ authenticated: true }>`
- Changes: every request made by `src/api.js` includes `x-app-password` when a session password exists

- [ ] **Step 1: Write failing password-store tests**

Create `src/password.test.js`:

```js
import { describe, expect, it } from 'vitest'
import { clearPassword, readPassword, savePassword } from './password.js'

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

describe('browser-session password', () => {
  it('stores and clears the password for the current session', () => {
    const storage = memoryStorage()
    expect(readPassword(storage)).toBe('')
    savePassword('class-secret', storage)
    expect(readPassword(storage)).toBe('class-secret')
    clearPassword(storage)
    expect(readPassword(storage)).toBe('')
  })
})
```

- [ ] **Step 2: Run the password-store test and verify failure**

Run: `npm test -- src/password.test.js`

Expected: FAIL because `src/password.js` does not exist.

- [ ] **Step 3: Implement session password storage**

Create `src/password.js`:

```js
const passwordKey = 'interview-prep-password'

function defaultStorage() {
  return globalThis.sessionStorage
}

export function readPassword(storage = defaultStorage()) {
  return storage?.getItem(passwordKey) ?? ''
}

export function savePassword(password, storage = defaultStorage()) {
  storage?.setItem(passwordKey, password)
}

export function clearPassword(storage = defaultStorage()) {
  storage?.removeItem(passwordKey)
}
```

- [ ] **Step 4: Attach the password header in the API layer**

Update `src/api.js`:

```js
import { readPassword } from './password.js'

async function request(path, options = {}) {
  const headers = new Headers(options.headers)
  const password = readPassword()
  if (password) headers.set('x-app-password', password)

  const response = await fetch(path, { ...options, headers })
  // retain the existing response parsing and error behavior
}

export function checkPassword(password) {
  return request('/api/auth-check', {
    headers: { 'x-app-password': password },
  })
}
```

Ensure `jsonRequest()` still supplies `Content-Type: application/json`; the `Headers` merge must retain it.

- [ ] **Step 5: Add the password gate to `App.jsx`**

Import the new helpers and `checkPassword`:

```js
import { checkPassword } from './api'
import { clearPassword, readPassword, savePassword } from './password'
```

Add state near the start of `App()`:

```js
const [authenticated, setAuthenticated] = useState(false)
const [passwordDraft, setPasswordDraft] = useState(() => readPassword())
const [passwordError, setPasswordError] = useState('')
const [checkingPassword, setCheckingPassword] = useState(false)
```

Change the initial data-loading effect so it runs only after authentication:

```js
useEffect(() => {
  if (authenticated) refreshData()
}, [authenticated, refreshData])
```

Add a submit handler:

```js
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
```

Before the existing application return, render this when unauthenticated:

```jsx
if (!authenticated) {
  return (
    <main className="password-page">
      <form className="password-panel" onSubmit={unlockApp}>
        <p className="eyebrow">Interview Prep Tracker</p>
        <h1>Enter the shared password</h1>
        <p>This class deployment uses one password to protect its interview data.</p>
        {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
        <label>
          Password
          <input
            type="password"
            value={passwordDraft}
            onChange={(event) => setPasswordDraft(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <button className="primary-button" disabled={checkingPassword} type="submit">
          {checkingPassword ? 'Checking…' : 'Open tracker'}
        </button>
      </form>
    </main>
  )
}
```

Do not display, log, or place the expected password in frontend code.

- [ ] **Step 6: Style the password gate**

Append focused styles to `src/App.css`:

```css
.password-page { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; }
.password-panel { width: min(100%, 30rem); border: 1px solid #d7e3e0; border-radius: 1rem; padding: clamp(1.5rem, 5vw, 2.5rem); background: #fff; box-shadow: 0 .5rem 1.6rem rgba(18, 58, 56, .08); }
.password-panel h1 { margin-bottom: 1rem; font-size: clamp(2rem, 8vw, 3.25rem); }
.password-panel .primary-button { width: 100%; margin-top: 1rem; }
```

- [ ] **Step 7: Run tests and build**

Run: `npm test -- src/password.test.js tests/auth.test.js`

Expected: PASS.

Run: `npm test`

Expected: all tests PASS.

Run: `npm run build`

Expected: PASS with no unresolved imports or JSX errors.

- [ ] **Step 8: Commit the password gate**

```bash
git add ps2-web-app/src/password.js ps2-web-app/src/password.test.js ps2-web-app/src/api.js ps2-web-app/src/App.jsx ps2-web-app/src/App.css
git commit -m "Add the shared-password entry screen"
```

---

### Task 5: Verify and harden persistent database behavior

**Files:**
- Modify: `server/index.js`
- Modify: `tests/restart.test.js`
- Modify: `tests/startup.test.js`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `databasePath` from Task 1
- Preserves: local default `data/interview-prep.db` and production `/var/data/interview-prep.db`

- [ ] **Step 1: Verify the child-process persistence check uses `DATABASE_PATH`**

Confirm `tests/restart.test.js` starts the child process with:

```js
env: {
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(port),
  DATABASE_PATH: databasePath,
},
```

Run: `npm test -- tests/restart.test.js`

Expected: PASS, proving a restarted production-shaped process reopens the same configured database file.

- [ ] **Step 2: Confirm there is no test-only runtime database interface**

Run: `rg -n 'TEST_DB_PATH' server tests`

Expected: no output. If a reference remains, replace it with `DATABASE_PATH` before continuing.

Keep database-directory creation immediately before `createDatabase(databasePath)` so `/var/data/interview-prep.db` is created on first startup.

- [ ] **Step 3: Verify first-start creation and restart persistence**

In `tests/startup.test.js`, add a test that passes a path in a new temporary subdirectory, starts the server, creates an interview through HTTP, closes the server, and verifies that the database file exists and contains the interview after reopening.

Use the existing temporary-directory cleanup and `createDatabase()` assertions already present in that file; do not duplicate the child-process coverage from `tests/restart.test.js`.

- [ ] **Step 4: Expand ignored local database patterns**

Update `.gitignore`:

```gitignore
node_modules/
dist/
data/*.db
data/*.db-*
.env
.env.*
!.env.example
*.log
logs/
```

- [ ] **Step 5: Run persistence and full tests**

Run: `npm test -- tests/startup.test.js tests/restart.test.js`

Expected: PASS.

Run: `npm test`

Expected: all tests PASS.

- [ ] **Step 6: Commit database-path hardening**

```bash
git add ps2-web-app/server/index.js ps2-web-app/tests/startup.test.js ps2-web-app/tests/restart.test.js ps2-web-app/.gitignore
git commit -m "Require the configured persistent database path"
```

---

### Task 6: Add continuous integration and gated deployment

**Files:**
- Create: `.github/workflows/ps3-deploy.yml`
- Modify: `package.json`

**Interfaces:**
- Consumes: repository secret `RENDER_DEPLOY_HOOK_URL`
- Produces: GitHub check named `test-and-build`
- Produces: Render deployment only after `test-and-build` succeeds on `main`

- [ ] **Step 1: Add a local CI script**

Add to `package.json`:

```json
"ci": "npm test && npm run build"
```

Run: `npm run ci`

Expected: all tests PASS and Vite builds `dist/`.

- [ ] **Step 2: Create the GitHub Actions workflow**

Create repository-root `.github/workflows/ps3-deploy.yml`:

```yaml
name: PS3 deploy

on:
  pull_request:
    paths:
      - "ps2-web-app/**"
      - ".github/workflows/ps3-deploy.yml"
  push:
    branches: [main]
    paths:
      - "ps2-web-app/**"
      - ".github/workflows/ps3-deploy.yml"

jobs:
  test-and-build:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: ps2-web-app
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: ps2-web-app/package-lock.json
      - run: npm ci
      - run: npm run ci

  deploy:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: test-and-build
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Render deploy
        env:
          RENDER_DEPLOY_HOOK_URL: ${{ secrets.RENDER_DEPLOY_HOOK_URL }}
        run: |
          test -n "$RENDER_DEPLOY_HOOK_URL"
          curl --fail --show-error --silent --request POST "$RENDER_DEPLOY_HOOK_URL"
```

The deploy-hook URL is a credential. Never paste it into the workflow file, a commit, or chat.

- [ ] **Step 3: Validate the workflow file locally**

Run: `npm run ci`

Expected: PASS.

Run from the repository root:

```bash
git diff --check -- .github/workflows/ps3-deploy.yml ps2-web-app/package.json
```

Expected: no output.

- [ ] **Step 4: Commit CI and deployment gating**

```bash
git add .github/workflows/ps3-deploy.yml ps2-web-app/package.json
git commit -m "Deploy PS3 only after checks pass"
```

---

### Task 7: Document and perform the Render setup

**Files:**
- Create: `DEPLOYMENT.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: `start:prod`, `DATABASE_PATH`, `APP_PASSWORD`, `/api/health`, and the GitHub workflow
- Produces: exact dashboard setup and verification record for the deployed application

- [ ] **Step 1: Write the deployment setup document**

Create `DEPLOYMENT.md` with these exact settings:

```markdown
# Deployment

## Render web service

- Repository: the assignments repository
- Root directory: `ps2-web-app`
- Runtime: Node
- Build command: `npm ci && npm run build`
- Start command: `npm run start:prod`
- Health check path: `/api/health`
- Automatic repository deploys: off; GitHub Actions uses the secret deploy hook after checks pass

## Persistent disk

- Mount path: `/var/data`
- `DATABASE_PATH`: `/var/data/interview-prep.db`

## Secret environment values

- `APP_PASSWORD`: a new shared class-project password
- GitHub Actions secret `RENDER_DEPLOY_HOOK_URL`: the Render service's deploy-hook URL

Enter secrets only in Render or GitHub's secret-setting screens. Do not put them in chat, source
files, `.env` files committed to Git, screenshots, or documentation.

## Live verification

1. Confirm the Render health check and deploy status are healthy/live.
2. Open the public URL and verify that no app data loads before the password is accepted.
3. Confirm an incorrect password is rejected and the correct password opens the tracker.
4. Create an interview and save one practice attempt through the public app.
5. Record the interview and attempt IDs or recognizable text without recording the password.
6. Push a visible text change to `main`.
7. Confirm the GitHub `test-and-build` check passes before the Render deploy begins.
8. Confirm the visible change reaches the public URL.
9. Confirm the interview and practice attempt from step 4 still exist.
10. Ask the coding agent, connected through Render's supported read-only integration or CLI login,
    to show the request's server log, the latest deploy status, and its build log. Sign in through
    the browser or your own terminal; never paste a token or password into chat.
```

- [ ] **Step 2: Link deployment instructions from the README**

Append to `README.md`:

```markdown
## Deployment

The production deployment design, required secrets, Render settings, and verification checklist
are documented in [DEPLOYMENT.md](DEPLOYMENT.md). Local development continues to use `npm start`
and the ignored SQLite file under `data/`.
```

- [ ] **Step 3: Run the final local verification**

Run: `npm run ci`

Expected: all tests PASS and the production frontend builds.

Run: `git status --short`

Expected: only `DEPLOYMENT.md` and `README.md` are changed for this task.

- [ ] **Step 4: Commit deployment documentation**

```bash
git add ps2-web-app/DEPLOYMENT.md ps2-web-app/README.md
git commit -m "Document the Interview Prep Tracker deployment"
```

- [ ] **Step 5: Configure Render without transmitting secrets through the agent**

In Render, create the web service and persistent disk using `DEPLOYMENT.md`. The learner enters `APP_PASSWORD` themselves. Create the service's deploy hook, then save its URL themselves as the GitHub Actions secret `RENDER_DEPLOY_HOOK_URL`.

Expected: no secret appears in terminal history, source files, commits, or chat.

- [ ] **Step 6: Push and verify the first deployment**

Push the implementation branch through the course's normal submission workflow. After it reaches `main`, verify GitHub's `test-and-build` job completes before the Render deployment begins, then complete every item under `Live verification` in `DEPLOYMENT.md`.

Expected: the public app loads, password protection works, a visible change auto-deploys, and saved interview/practice data remains after the redeploy.
