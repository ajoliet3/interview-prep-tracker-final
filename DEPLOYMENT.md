# Deployment

## Render web service

- Root directory: `ps2-web-app`
- Runtime: Node
- Build command: `npm ci && npm run build`
- Start command: `npm run start:prod`
- Health check path: `/api/health`
- Automatic deploys: off; GitHub Actions triggers deployment after checks pass

## Persistent disk

- Mount path: `/var/data`
- `DATABASE_PATH`: `/var/data/interview-prep.db`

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
