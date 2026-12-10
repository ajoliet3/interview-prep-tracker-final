# Interview Prep Tracker Deployment Design

## Purpose

Deploy the existing Interview Prep Tracker so its frontend, backend, and database are available
online. The deployment must preserve data across restarts and redeploys, protect the backend with
one shared password, and deploy automatically from the repository's `main` branch only after the
test suite passes.

## Hosting approach

Use one Render web service for both the React frontend and Express backend. Attach a persistent
Render disk for the SQLite database.

This arrangement keeps the frontend and API at one origin, avoiding CORS configuration and a
separate production API URL. It also preserves the app's existing SQLite architecture rather than
adding a database migration to the scope of this assignment.

## Application architecture

Render builds the React application into static files. The Express server serves those files and
continues to handle all `/api` routes. Browser requests therefore go to one public address:

- page and asset requests are served from the React production build;
- `/api` requests are handled by Express;
- Express reads and writes the SQLite database on the persistent disk.

The server must listen on Render's `PORT` using a public network interface rather than only
`127.0.0.1`.

## Database and persistence

Production receives a fresh SQLite database created by the application code. The production
database is not copied from the developer's laptop and is not shared with development.

The database path is supplied through production configuration and points inside the persistent
disk's mount directory. On first startup, the existing database setup code creates the tables and
inserts the built-in starter questions. User-created interviews, questions, and practice attempts
remain on the persistent disk when the service restarts or a new version is deployed.

Local development continues to use its existing local SQLite database.

## Password protection and secrets

The deployed app uses one shared class-project password. The expected password is stored in
Render's secret environment settings and is never committed to Git.

The frontend asks a visitor for the password. The backend validates it before allowing protected
API requests. A missing or incorrect password receives an authorization error without revealing
the configured password. The protection is intended for the assignment requirement, not as a
general multi-user account system.

## Build and automatic deployment

Every push to `main` starts the repository's automated checks. Render deploys that commit only
after the checks pass. A failed check or failed build must leave the previous working deployment
available.

The production build process must:

1. install dependencies;
2. run the test suite;
3. build the React frontend;
4. start the Express production server.

No `.env` file, database file, password, token, or connection secret is committed to the
repository.

## Failure behavior

- If tests fail, the new commit is not deployed.
- If the production build or startup fails, the previous working deployment remains live where
  the host supports that behavior.
- If the persistent disk is unavailable or its path is misconfigured, the server fails clearly
  instead of silently creating a disposable database elsewhere.
- Failed API authorization returns an appropriate error and does not read or change application
  data.

## Verification

The deployment is complete when all of the following have been demonstrated:

1. The public URL loads the Interview Prep Tracker.
2. The frontend can successfully use the deployed API.
3. The API rejects a missing or incorrect shared password and accepts the correct one.
4. A new interview and practice attempt can be saved through the public app.
5. A visible code change pushed to `main` passes checks and appears at the public URL automatically.
6. The previously saved interview and practice attempt remain after that redeploy.
7. The host's deployment status, build log, and server log can be inspected without placing a
   password or token in chat.

## Deliberate non-goals

This deployment does not add individual user accounts, social login, roles, database backups,
multiple environments, or a migration from SQLite to Postgres. Those can be considered separately
after the assignment's deployment requirements are met.
