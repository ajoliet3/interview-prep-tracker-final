# Deployment

## Render web service

- Root directory: leave blank; the repository root contains the app
- Runtime: Node
- Build command: `npm ci && npm run build`
- Start command: `npm run start:prod`
- Health check path: `/api/health`
- Automatic deploys: on from the repository's `main` branch

## Persistent disk

- Mount path: `/var/data`
- `DATABASE_PATH`: `/tmp/interview-prep.db` on the free Render plan, or `/var/data/interview-prep.db` when using a persistent disk

## Secrets

- `APP_PASSWORD`: enter a shared class-project password in Render
- `RENDER_DEPLOY_HOOK_URL`: save the Render deploy-hook URL as a GitHub Actions secret

Never commit secrets, `.env` files, database files, or deploy-hook URLs.

## Verification

1. Confirm `/api/health` and the Render deployment are healthy.
2. Confirm the app blocks data access until the correct password is entered.
3. Create an interview and practice attempt through the public app.
4. Push a visible text change to `main` and confirm the checks pass before deployment.
5. Confirm the text change appears and the saved records remain after redeployment.
