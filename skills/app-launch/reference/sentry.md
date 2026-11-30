# Error reports (Sentry)

On from day one, for every app (Robert, Nov 2026): the launch check counts it missing until it's on.

**Why.** Know when something breaks for someone, on the web, in the apps or on the server, before they tell you.
Uncaught errors and crashed screens in the web and the apps, and every 500 on the server.

## What the agent does

With Claude's **Sentry** connector:

- Makes a team of the app's own, a project on it named after the app's slug (platform React Native), in the `fohm` organisation (`create_team`, `create_project`).
- Puts its DSN (public by design) into Doppler's `apps` project as `<PREFIX>__SENTRY_DSN`, then runs `fohm-scaffold sync --app <PREFIX> --redeploy`, which writes it to Vercel as `SENTRY_DSN` ([doppler.md](doppler.md)).
- Reads issues when something breaks (`search_issues`).
- Later, for native crash symbolication and source maps, adds `@sentry/react-native` (see its Expo guide).

Without the connector: sentry.io → new project (platform: React Native) → the DSN into Doppler as above.

## What is the person's

- Nothing: **Let Members Create Projects** is on in Fohm's organisation (Nov 2026), so the agent makes each app's project.
  If a create is ever refused ("disabled this feature for members"), an owner turns it back on: Sentry → Settings → the organisation → General Settings → Membership → Let Members Create Projects.

## How to check it

- `curl -s https://<domain>/api/health | jq .integrations.sentry` is `true` after a redeploy.
