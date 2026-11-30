# Doppler (where the keys live)

Takes: about fifteen minutes once for the business, then nothing for each new app but typing its own keys.

**Why.** Every app's keys sit in one place, set once and synced into each app's Vercel project, so nobody pastes the same key into five projects.
Keys every app uses (`SLACK_WEBHOOK_URL`, `RESEND_API_KEY`) live once in a project called `shared`, beside the accounts' keys that set apps up (`EXPO_TOKEN`, `DOPPLER_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN` and the rest in [accounts.md](accounts.md)), which `fohm-scaffold secrets` copies onto each new repository and which never reach an app.
Keys that belong to one app live in that app's own project, so its spend and its revocation are its own: `ANTHROPIC_API_KEY` is one of these, from the app's own Anthropic workspace (Robert's choice, Nov 2026).
An app's project holds its own keys and a reference to each shared one, so changing a shared key changes it in every app.
Without Doppler, the Vercel team's shared variables are the fallback ([accounts.md](accounts.md)).

## What the agent does

- Runs Set up app on GitHub with the `DOPPLER_TOKEN` repository secret (put there with the others by `doppler run -p shared -c prd -- npx github:rhoneybul/fohm-scaffold secrets --repo owner/name`), or from the session with `DOPPLER_TOKEN=proxy-injected` once the environment holds the token (`request_credential`, host `api.doppler.com`; [accounts.md](accounts.md), *Running it from a Claude session*).
  The first run makes the app's project, so starting an app needs nothing in Doppler by hand.
- Set up app's `doppler` step, before Vercel's, does the rest, and a second run changes nothing:
  - the app's project, named its slug (or `DOPPLER_PROJECT`), made if missing, with its `dev`, `stg` and `prd` configs;
  - in `prd`, each of the app's own keys by name and empty, for the person to fill (`ANTHROPIC_API_KEY`, or the list in `DOPPLER_APP_SECRETS`);
  - in `prd`, a reference to each name in `shared/prd` (`DOPPLER_SHARED_PROJECT`, default `shared`): the value is the literal `${shared.prd.SLACK_WEBHOOK_URL}`;
  - but never an account's key (`isSetupKey`: the tokens Set up app uses, any service account, personal API key or admin token), and one already in the app's config is taken out before the sync: an app's first run once referenced `SUPABASE_ACCESS_TOKEN`, which the sync would have copied into the app's production variables (Nov 2026);
  - a Vercel team shared variable of the same name unlinked from the app's Vercel project, or the two clash (a token that can't list the team's shared variables, a 403, has none linked to unlink);
  - the sync from `prd` to the Vercel project's production variables, if there isn't one: `import_option: prefer_integration`, so Doppler first imports what the Vercel project already has and keeps it, and nothing live is wiped;
  - a redeploy of production, so the synced variables take effect.
- Previews keep their own Vercel variables: the sync is production only.
- Variables Vercel marks Sensitive can't be imported, so they stay in Vercel untouched: `SUPABASE_DB_URL`, which Set up app writes, is one.
- Set up app then links from the Vercel team only the shared variables Doppler doesn't sync, so no name is set twice.
- Reads only names (`GET /v3/configs/config/secrets/names`), never `/secrets` or `/secret`, which answer with values; a write's answer, which carries values, is dropped unread.
- Never asks for a value, and never types one: the person types each into Doppler's dashboard.
- Gives the person the link to the app's config: `https://dashboard.doppler.com/workplace/<workplace slug from GET /v3/me>/projects/<project>/configs/prd`.

### What went wrong before (Aulo, Nov 2026)

- **A token that didn't work skipped the whole step**, so the app shipped with no Doppler project or sync, and the keys the person then typed into Doppler never reached Vercel. The new-app skill now treats a skipped or failed `doppler` step as a stop: ask for a personal token with `request_credential` and run it again.
- **The free plan has 5 config syncs**, one per Vercel project, and a sixth fails with `limitError`. Set up app's hint says so: the Team plan, or delete a sync no app needs. Say it to the person at once; don't leave the app without its sync.
- **A key the Vercel team already gives the app** (Aulo's `ANTHROPIC_API_KEY` was a team shared variable) used to be named empty in Doppler, unlinked from the team and synced over with nothing, which would have switched the app's AI off. Set up app now leaves such a key on the team's variable and says so; type it into the app's Doppler config, then run Set up app again to move it.

## What is the person's

Once for the business, not once an app:

1. **The workplace**: doppler.com → sign up → a workplace for the business (for example `fohm`).
2. **The shared project**: Projects → + → `shared`; in its `prd` config, the keys every app uses (`SLACK_WEBHOOK_URL`, `RESEND_API_KEY`), typed there and nowhere else.
3. **The token**: Doppler → the account → Tokens → a personal token (`dp.pt.…`), typed into `shared/prd` as `DOPPLER_TOKEN`, so `fohm-scaffold secrets` puts it on each new repository with the other keys, and into the Claude environment's secure form when the agent asks (host `api.doppler.com`); never in a chat, an issue or a repository's files.
4. **The integrations**: Doppler → Integrations → Vercel (the team), and Railway for an app whose API runs there.

For each new app:

1. Its own keys, in the app's project → `prd` (the link the agent gives): `ANTHROPIC_API_KEY` from a new workspace in the Anthropic console for this app (platform.claude.com → Workspaces → + → API keys).
2. Nothing else: the sync carries them to Vercel, and a key changed in Doppler reaches the app at its next deploy.

### An app whose API runs on Railway

- Doppler's Railway sync adds and updates the variables in its config, and leaves every other variable on the service alone.
- Importing from Railway (`import_option: prefer_integration`) brought nothing in for Naz's API (Nov 2026), so don't count on it to take over a live service's variables.
- So for a live Railway app, give its Doppler project only the names Doppler should manage (for example `SLACK_WEBHOOK_URL` as `${shared.prd.SLACK_WEBHOOK_URL}`), sync with `import_option: none` and `redeploy_service: false`, and let the next deploy pick it up.
- The sync's `data` is `project_id`, `environment_id`, `service_id` (from `GET /v3/integrations/integration/options?integration=<slug>`) and `redeploy_service`.
- Moving all of a live app's variables into Doppler is its own step: copy them in by hand in Doppler's dashboard first, then sync.
- A Railway account token (railway.com → Account Settings → Tokens, for the workspace the app is in; not a project token, which answers "Not Authorized" to the account's API) lets the agent change a service's variables at `backboard.railway.com`.

## How to check it

- `npm run launch:check` (with `DOPPLER_TOKEN`) shows the Doppler group: the app's project, each of its own keys and each reference by name, the names in `shared`, and the sync with its status and last run.
- Doppler's API can't say whether a secret has a value without answering with the value, so the check names keys and never reads one: an empty key shows as its integration off in `curl -s https://<domain>/api/health | jq .integrations` after a redeploy.
- `curl -s https://api.doppler.com/v3/integrations` (in a session, through the proxy) lists each sync with `lastSyncedAt` and `status`, and no values.
