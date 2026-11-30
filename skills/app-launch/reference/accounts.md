# The accounts every app shares

Takes: about an hour, once, for every app after it; each new app then needs about ten minutes of the person's clicks.

**Why.** Naz, Etapa and every app made from the template publish from the same Apple team, Expo account, Play account, Vercel team and GitHub organisation.
A key that lives on the account is set up once; a key that lives on a project is pasted again for every app, and that is where launches stall.
So each key goes on the highest level that can hold it.

## What the agent does

- Reads which accounts already exist from an app built like this one (Naz's and Etapa's `app.json` `owner`, `eas.json` `submit`, and their workflows' `secrets.*`) before asking for anything, and puts the same ids in the new app (`appleTeamId`, the Expo `owner`).
- Creates each new app's projects itself with the connectors (Supabase, Vercel, PostHog, Sentry, GitHub; Expo through Publish's first run), in the organisation or team below, never under a personal account when one exists.
- Runs **Set up app** (`.github/workflows/setup.yml`, `scripts/setup-app.mjs`) with the GitHub tools (`actions_run_trigger`) once the repository is in the organisation, and again after any key is added; it reads what is there first, so a second run changes nothing:
  - GitHub: the ruleset on `main` and the merge buttons (`REPO_ADMIN_TOKEN`);
  - Supabase: the project (found by name, else made), its sign-in URLs (the site and `<scheme>://**`), Apple sign-in for the bundle id once `app.json` asks for it, Google once its client is set, and a database password made on the runner and written straight into Vercel, so nobody ever sees it (`SUPABASE_ACCESS_TOKEN`);
  - Doppler: the app's project, its own keys by name (empty, for the person), a reference to each key in `shared`, a clashing Vercel team variable unlinked, and the sync to the Vercel project's production variables ([doppler.md](doppler.md); `DOPPLER_TOKEN`);
  - Vercel: the project, `SUPABASE_DB_URL`, `SUPABASE_PUBLISHABLE_KEY` and `OWNER_EMAIL`, the team's shared variables Doppler doesn't sync linked, then a redeploy (`VERCEL_TOKEN`);
  - Firebase: the app's Android app in the shared project, its `google-services.json` into EAS as `GOOGLE_SERVICES_JSON` (`FIREBASE_SERVICE_ACCOUNT`);
  - App Store Connect: the bundle id registered with Apple, and once the owner has made the app on App Store Connect, its Apple ID written into `eas.json`, signed with the key the Expo account holds (`api.appstoreconnect.apple.com` allowed in the Claude environment; no key stored there);
  - Expo: the project made if missing, the bundle id registered and the account's App Store Connect key assigned to the iPhone app for builds and submissions, so a build with nobody signed in makes its own certificate and profile;
  - Expo: the project linked, and the shared FCM V1 and Play submission keys on its Android credentials (`EXPO_TOKEN`).
- The team is whoever signs in to the dashboard at `/admin` with an email in `OWNER_EMAIL` (comma-separated, a variable, not a secret: it counts only once Supabase confirms the address), so there is no owner code to make or hand over.
- Writes on the app's checklist only what is new for this app (the per-app list below), and says which keys it inherited.

### Where each key lives

| Key | Level | Where | Shared by every app |
| -- | -- | -- | -- |
| App Store Connect API key (`.p8`, App Manager) | Apple team | expo.dev → Account settings → Credentials → App Store Connect API Keys | yes |
| Google Play service account JSON | Play account | expo.dev → Account settings → Credentials → Google Service Account Keys; Play Console → Users and permissions → the account → **Account permissions** (release to testing tracks, manage testing tracks) | yes |
| The Expo token (a robot user, Developer role) | Expo account | Doppler `shared/prd`, from where `fohm-scaffold secrets` puts it on each repository for Publish and Set up app; and the Claude environment, through the agent's secure form (host `api.expo.dev`), for releases from a session | yes |
| The Doppler token (a personal token, `dp.pt.…`) | Doppler workplace | Doppler `shared/prd` itself, put on each repository by `fohm-scaffold secrets` for Set up app's Doppler step; and the Claude environment's secure form (host `api.doppler.com`) | yes |
| `ANTHROPIC_API_KEY` | the app's own Anthropic workspace | Doppler, the app's project → `prd`, synced to its Vercel project ([doppler.md](doppler.md)) | no: a workspace and key per app, so spend and revocation are per app (Robert's choice, Nov 2026) |
| `RESEND_API_KEY` | Resend account | Doppler `shared/prd`, referenced from each app's project; `EMAIL_FROM` stays per app (its own domain) | the key yes, the domain no |
| `SLACK_WEBHOOK_URL` | the business's Slack | Doppler `shared/prd`, referenced from each app's project: one channel every app posts its team pings to ([slack.md](slack.md)) | yes |
| `REPO_ADMIN_TOKEN` (fine-grained, Administration: read and write), `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN`, `FIREBASE_SERVICE_ACCOUNT`, `PLAY_SERVICE_ACCOUNT_JSON` | the accounts | Doppler `shared/prd`, put on each repository's Actions secrets by `fohm-scaffold secrets` (or GitHub organisation secrets), for Set up app. Set up app never references one into an app's own Doppler config (`isSetupKey`), so a sync can't carry an account's key into an app's hosting | yes |
| `OWNER_EMAIL`, `VERCEL_TEAM`, `SUPABASE_ORG` | the business | GitHub organisation variables | yes |
| `SUPABASE_DB_URL`, `STRIPE_*`, `POSTHOG_KEY`, `SENTRY_DSN`, `TAPP_*` | the app | Doppler `apps` under the app's prefix, synced to Vercel ([doppler.md](doppler.md)) | no |
| The Google OAuth client, the Apple sign-in key | the app | Supabase → Authentication → Providers | no: each consent screen names its app |

**Doppler is where the keys live** (Nov 2026, set up first for Strawberry Fields): a `shared` project for the keys every app uses, a project per app for its own keys and references to the shared ones, each synced to its Vercel project's production variables ([doppler.md](doppler.md)).
Without Doppler, the fallback is the Vercel team's shared variables (Settings → Environment Variables → shared, Sensitive), which Set up app links to each project; with it, Set up app links only the names Doppler doesn't sync.
An app whose API runs on Railway (Naz, Etapa) keeps the same split: Doppler's Railway integration, else a Railway **project's shared variables** or each service's Variables, referenced rather than retyped, and never in the repository.

### Running it from a Claude session

**Never move a session to a new environment mid-build to reach one more host.**
The environment's network secrets (the Supabase, Vercel, Expo and Doppler tokens) belong to the environment the session started in, and a new one starts without them: one app's session made a personal environment to reach a data source, then couldn't reach Doppler, Expo or Vercel again (Nov 2026).
Add the host to the current environment with `update_environment` instead; where it can't hold the token a step needs, the repository's Actions secrets and a workflow run (Set up app, Publish) do the same job.

**The tokens live on the person's Default environment** (Nov 2026): Doppler, Expo, Vercel, Supabase, the PostHog personal API key and the rest are its network secrets, and `request_credential` saves a new one on whichever environment the session runs in.
So app-building sessions, and the scheduled tasks that start them (*Port to the template*), run in **Default**; start a session elsewhere and none of the tokens are there.
`get_environment` names the session's environment and lists its network secrets by name; if a token the launch needs isn't listed, the session is in the wrong environment.

The same script runs in a Claude cloud session whose environment holds the tokens as network secrets (the agent asks for each with `request_credential`: `api.supabase.com`, `api.vercel.com`, `api.expo.dev`, `api.doppler.com`), so nothing waits on GitHub secrets.
Node's fetch then needs the proxy: `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`, each token variable set to the placeholder `proxy-injected`, `APP_FOLDER`, `VERCEL_TEAM`, `VERCEL_PROJECT` and `OWNER_EMAIL` set, then `node scripts/setup-app.mjs` in the app's folder.
Keys already on the Expo account are reused by their client email (`EXPO_FCM_KEY_EMAIL`, `EXPO_PLAY_KEY_EMAIL`), so no key file passes through the session.
The ruleset and Firebase still run on GitHub (they need a GitHub admin token or a key file); the store builds run on Expo's servers, started from the session (`scripts/release.ts`, [testflight.md](testflight.md)).

## What is the person's

### Once, for every app

1. **Expo**: expo.dev → the account → Settings → Robot users → a robot with the Developer role → its token, kept in a password manager.
2. **Apple**: App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → +, App Manager; download the `.p8` (it downloads once), then upload it on the Expo account's Credentials, not a project's.
3. **Google Play**: upload the service account JSON on the Expo account's Credentials, and give it Account permissions in Play Console so every new app is covered.
4. **GitHub**: the keys below go on each app's repository (Settings → Secrets and variables → Actions) when the repositories stay under a personal account (Robert's choice, Nov 2026: rhoneybul, with the existing Expo account and App Store Connect team).
   They live once in Doppler's `shared/prd` (`EXPO_TOKEN`, `DOPPLER_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN`, `REPO_ADMIN_TOKEN`, `FIREBASE_SERVICE_ACCOUNT`, `PLAY_SERVICE_ACCOUNT_JSON`), and one command from the person's own machine copies them onto a new repository, with the GitHub and Doppler CLIs signed in:
   `doppler run -p shared -c prd -- npx github:rhoneybul/fohm-scaffold secrets --repo owner/name` (or `--all` for every repository).
   Without Doppler, the values exported in the shell or through a password manager (`op run -- …`) do the same. Each value goes to `gh` on its standard input; nothing passes through a chat, and a Claude session can't run it (its keys stay in the proxy).
   The agent asks for this the moment the repository exists, as the first launch step, and gives the command with the repository's name filled in: an app whose repository had none of them stalled on Set up app, then on Publish, a token at a time (Nov 2026).
   An organisation (github.com → + → New organization) holds them once for every repository instead; moving a repository into it means installing Vercel's, Railway's and Expo's GitHub apps on the organisation, or their deploys stop.
5. **Doppler** ([doppler.md](doppler.md)): the workplace, the `shared` project with `SLACK_WEBHOOK_URL` and `RESEND_API_KEY` in `prd`, a personal token in `shared/prd` as `DOPPLER_TOKEN` (and into the Claude environment's secure form), and Integrations → Vercel (and Railway where an API runs there).
   Without Doppler: the Vercel team → Settings → Environment Variables → shared: `RESEND_API_KEY` and `SLACK_WEBHOOK_URL` ([slack.md](slack.md)), Sensitive.
6. **Sentry**: the organisation → General Settings → **Let Members Create Projects** (on for Fohm since Nov 2026), so the agent makes each app's project.
7. **Supabase**: renew the session's Supabase management token (the environment's network secrets) when the management API refuses the proxy, so the agent sets each app's URL configuration itself.

8. **The Set up app keys**, as secrets on the repository (or the organisation's), each of the right kind (the wrong kind fails with the service's own words, which Set up app follows with which token it needs: `hintFor`): `REPO_ADMIN_TOKEN`, `SUPABASE_ACCESS_TOKEN` (a personal access token, `sbp_…`: supabase.com → Account → Access tokens; a project's anon, service role or publishable key is refused as "JWT could not be decoded"), `VERCEL_TOKEN` (vercel.com → Account settings → Tokens, scoped to the team that owns the projects; one that can't list the team's shared variables still works, and Set up app sets the project's own), `FIREBASE_SERVICE_ACCOUNT` (the shared Firebase project's Admin service account) and `PLAY_SERVICE_ACCOUNT_JSON`; and as variables `OWNER_EMAIL`, `VERCEL_TEAM` and `SUPABASE_ORG`.
9. **Google sign-in, once:** one Google Cloud project with the business's consent screen (its name, logo, privacy and terms), verified once; Google has no API for it.

### For each new app

1. The final name, before the store records: they carry it ([testflight.md](testflight.md)).
2. Its own Anthropic workspace and key (platform.claude.com → Workspaces), typed into the app's Doppler project ([claude.md](claude.md)).
3. Google Play → Create app, and upload the first build by hand (Testing → Internal testing): Google has no API for either. Every later build uploads itself.
4. When Google sign-in goes in: its web and iOS OAuth clients in the shared Google Cloud project ([google.md](google.md)); the IDs to the agent in the chat (they're public, and go into `APP.google`), the web secret as the repository secret `GOOGLE_WEB_CLIENT_SECRET`; Set up app puts them into Supabase.

Everything else is Set up app's.

### A secret is never in the chat

When the person offers to paste a token, the agent says why not in a line (the chat is kept, and an account token opens every app), and gives the place it goes instead: the repository's secrets page, `https://github.com/<owner>/<repo>/settings/secrets/actions`, with the secret's exact name.
A person asked "why" three times before that was said plainly (Nov 2026).

## How to check it

- `npm run launch:check` in the app, with the same variables as Set up app: every account, key and setting above, done or missing, with the fix for each missing one (Set up app ends with its summary).

- Expo: `npx eas-cli credentials` in the app (with `EXPO_TOKEN`) lists the account's App Store Connect key and the Google service account against the project.
- Expo: `EXPO_TOKEN=proxy-injected npx eas-cli whoami` in a session names the robot.
- Vercel: `get_project_env` or `filter_project_envs` on the new project lists `ANTHROPIC_API_KEY` (synced from Doppler, or shared) without showing its value, and `curl -s https://<domain>/api/health | jq .integrations` reports the AI on.
- Play: the new app is listed in Play Console with the service account under its users.
