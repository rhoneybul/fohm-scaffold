# Doppler (where the keys live)

Takes: about fifteen minutes once for the business, then nothing for each new app but typing its own keys.

**Why.** Every app's keys sit in one place and reach each app's Vercel (and Expo, Railway, GitHub) through **our own sync**, `fohm-scaffold sync` (`lib/sync.mjs`), so nobody pastes the same key into five projects.
Doppler's own syncs stop at five on its free plan, and its projects at ten, while there's a new app every week or two; none of them reaches Expo (Nov 2026). Our sync has no cap.

**Two projects, for every app:**

- **`shared`** (`prd`): the keys every app uses (`SLACK_WEBHOOK_URL`, `RESEND_API_KEY`), beside the accounts' keys that set apps up (`EXPO_TOKEN`, `DOPPLER_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN` and the rest in [accounts.md](accounts.md)), which `fohm-scaffold secrets` copies onto each new repository and which never reach an app (`isSetupKey`).
  A key here reaches **every** app: one that belongs to one app goes in `apps` under its prefix instead.
- **`apps`** (`prd`): each app's own keys, named `<PREFIX>__<NAME>` (`AULO__ANTHROPIC_API_KEY`; the prefix is the slug in capitals, `strawberry-fields` → `STRAWBERRY_FIELDS`), so its spend and its revocation are its own (an app's `ANTHROPIC_API_KEY` comes from its own Anthropic workspace: Robert's choice, Nov 2026); and `<PREFIX>__SYNC`, where they go, as JSON:
  `{"vercel": [{"team": "team_…", "project": "aulo"}], "railway": [{"project": "…", "environment": "…", "service": "…"}], "expo": {"app": "@fohm/aulo", "names": []}, "github": {"repo": "owner/name", "names": []}}`.

**What goes where.** An app gets the shared keys and its own (its own win), the prefix taken off.
`"shared": ["SLACK_WEBHOOK_URL"]` in its `__SYNC` takes only the shared keys listed, and `"shared": []` none: an app whose service already has its own values (Etapa's and Naz's Railway APIs, with their own Resend keys) lists only what Doppler should own there.
The servers (Vercel's production variables, a Railway service) get all of them; an iPhone or Android build (Expo) gets only its `EXPO_PUBLIC_` keys and the names in `expo.names`, and GitHub Actions only `github.names`, so a server secret never lands in a build.
Nothing on a target is ever deleted. A key in `apps` with no prefix, or a prefix with no `__SYNC`, stops the run: a typo never sends a key nowhere, or somewhere else.

Without Doppler, the Vercel team's shared variables are the fallback ([accounts.md](accounts.md)).

## What the agent does

- Runs Set up app on GitHub with the `DOPPLER_TOKEN` repository secret (put there with the others by `doppler run -p shared -c prd -- npx github:rhoneybul/fohm-scaffold secrets --repo owner/name`), or from the session with `DOPPLER_TOKEN=proxy-injected` once the environment holds the token (`request_credential`, host `api.doppler.com`; [accounts.md](accounts.md), *Running it from a Claude session*).
- Set up app's `doppler` step, before Vercel's, and a second run changes nothing in Doppler:
  - the `apps` project, made if missing (once, for every app);
  - in it, each of the app's own keys by name and empty, for the person to fill (`<PREFIX>__ANTHROPIC_API_KEY`, or the list in `DOPPLER_APP_SECRETS`), and `<PREFIX>__SYNC` if missing: the app's Vercel project, and its Expo app;
  - never an account's key: one under the app's prefix is taken out;
  - a key the Vercel team already gives the app (an AI key as a team shared variable) is left on the team, never named empty: type it into Doppler, then run Set up app again to move it;
  - a Vercel team shared variable of a name the sync writes, unlinked from the app's project, or the two clash;
  - then `npx -y github:rhoneybul/fohm-scaffold sync --app <PREFIX> --redeploy`.
- **The sync runs daily** (the *Template ports* Claude session's daily task, from the environment that holds the tokens, and `.github/workflows/sync.yml` in fohm-scaffold where its repository has the secrets), and on demand: `DOPPLER_TOKEN=… VERCEL_TOKEN=… EXPO_TOKEN=… node bin/fohm-scaffold.mjs sync [--app AULO] [--dry-run] [--redeploy]` in fohm-scaffold.
  A Vercel variable carries a short hash of its value in its comment, so an unchanged key isn't written again, and `--redeploy` deploys only where something changed.
- Values go from API to API and are never printed: the sync, Set up app and the launch check name keys only.
- Gives the person the link to the config: `https://dashboard.doppler.com/workplace/<workplace slug from GET /v3/me>/projects/apps/configs/prd`.

### What went wrong before (Nov 2026)

- **A token that didn't work skipped the whole step**, so an app (Aulo) shipped with no keys in Doppler, and keys the person then typed there never reached Vercel. The new-app skill treats a skipped or failed `doppler` step as a stop: ask for a personal token with `request_credential` and run it again.
- **Doppler's free plan has 5 syncs and 10 projects**, one sync per Vercel project and one project per app, and the sixth app's sync failed with `limitError`. So every app now lives in `apps` under its prefix, and our sync replaces Doppler's.
- **Taking a key out of `shared` while a Doppler sync still read it as a reference** sent the reference's own text (`${shared.prd.NAME}`) to Naz's Railway for a few minutes: remove a Doppler sync before the shared key it references, never after.
- **A key the Vercel team already gives the app** used to be named empty, unlinked from the team and synced over with nothing, which would have switched the app's AI off. Set up app now leaves such a key on the team and says so.

## What is the person's

Once for the business, not once an app:

1. **The workplace**: doppler.com → sign up → a workplace for the business (for example `fohm`).
2. **The shared project**: Projects → + → `shared`; in its `prd` config, the keys every app uses, typed there and nowhere else.
3. **The token**: Doppler → the account → Tokens → a personal token (`dp.pt.…`), typed into `shared/prd` as `DOPPLER_TOKEN`, so `fohm-scaffold secrets` puts it on each new repository, and into the Claude environment's secure form when the agent asks (host `api.doppler.com`); never in a chat, an issue or a repository's files.
4. No Doppler integrations are needed: our sync writes to Vercel, Expo, Railway and GitHub with their own tokens.

For each new app:

1. Its own keys, in `apps` → `prd` (the link the agent gives), under its prefix: `<PREFIX>__ANTHROPIC_API_KEY` from a new workspace in the Anthropic console for this app (platform.claude.com → Workspaces → + → API keys).
2. Nothing else: the sync carries them out within the day, or at once when the agent runs it.

### An app whose API runs on Railway

- The sync upserts only the keys that changed onto the service (`variableCollectionUpsert`, `replace: false`), leaving every other variable alone, and deploys only with `--redeploy`.
- The `railway` target is `project`, `environment` and `service` ids, and optionally `names`: a second service of the app (an MCP server beside its API) lists the keys it needs and gets only those, never the app's other keys.
- A Railway account token (railway.com → Account Settings → Tokens, for the workspace the app is in; not a project token, which answers "Not Authorized") lets the sync read and write a service's variables. Without one that reaches the service, keep Doppler's own Railway sync for it (Naz's API, Nov 2026): one built-in sync is well within the free plan.

## How to check it

- `npm run launch:check` (with `DOPPLER_TOKEN`) shows the Doppler group: the app's keys in `apps` by name, the names in `shared`, and whether `<PREFIX>__SYNC` is there.
- `node bin/fohm-scaffold.mjs sync --dry-run --app <PREFIX>` in fohm-scaffold names what each target would get, and what's unchanged, without writing.
- Doppler's API can't say whether a secret has a value without answering with the value, so the checks name keys and never read one: an empty key shows as its integration off in `curl -s https://<domain>/api/health | jq .integrations` after a redeploy.
