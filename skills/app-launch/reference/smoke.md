# Smoke tests against production

**Why.** The Smoke workflow tests the live site each time main deploys, so a broken release is caught in minutes.
It checks `/api/health` is up with its database, the web app and its pages load, and member data still needs a sign-in (`tests/smoke/`); it only reads.

## What the agent does

- After the first deploy: `gh variable set SMOKE_URL --body https://<domain>` (or GitHub → the repository → Settings → Secrets and variables → Actions → Variables → New: `SMOKE_URL`).
  Without it the workflow stays off.
- In-repo: the variable is `APP_SMOKE_URL`, and App smoke (`.github/workflows/app-smoke.yml`) runs by hand: Actions → App smoke → Run workflow, after each deploy (another project in the repository deploys too).
- After a merge, waits for the production deployment and the Smoke run, and reads its result.

## The apps on a simulator

- The iPhone and Android apps get their own smoke on an Expo cloud simulator, run by the agent with the Expo connector: `docs/SIMULATOR-SMOKE.md` in the app has the build (the `simulator` profile in `eas.json`), the steps and the cost.
- It runs once the launch check is green, after a change to native code, `app.json` or `eas.json`, and before every submission for review.
- It catches what the web smoke can't: an app whose `expo.extra.apiUrl` doesn't answer opens on Can't reach, never in demo mode, and the publish workflow's `check_backend` job (`scripts/check-backend.mjs`) won't build it at all.

## What is the person's

- Nothing, unless the agent can't set repository variables: then the one click above.

## How to check it

- The launch check's *The apps' backend (app.json apiUrl)* is done, and the simulator smoke's screenshots show sign-in with no Can't reach screen.

- `gh run list --workflow smoke.yml --limit 1` shows a green run after the latest deploy; locally, `SMOKE_URL=https://<domain> npm run test:smoke`.
