/**
 * fohm-scaffold sync: Doppler to every place an app reads its keys from, with
 * no cap on apps (Doppler's own syncs stop at five on its free plan, and none
 * reaches Expo).
 *
 * Doppler holds two projects:
 * - `shared` (`prd`): the keys every app uses (`RESEND_API_KEY`,
 *   `SLACK_WEBHOOK_URL`), beside the accounts' keys that set apps up
 *   (`isSetupKey`), which never reach an app.
 * - `apps` (`prd`): each app's own keys, named `<PREFIX>__<NAME>`
 *   (`AULO__ANTHROPIC_API_KEY`), and its targets as JSON in `<PREFIX>__SYNC`:
 *   {"vercel": [{"team": "team_…", "project": "aulo"}],
 *    "railway": [{"project": "…", "environment": "…", "service": "…", "names": ["ONLY_THIS"]}],
 *    "expo": {"app": "@owner/slug", "names": ["SENTRY_AUTH_TOKEN"]},
 *    "github": {"repo": "owner/name", "names": ["SOME_CI_KEY"]},
 *    "shared": ["SLACK_WEBHOOK_URL"]}
 *   `shared` (optional) picks which shared keys the app takes: all of them by
 *   default, only those listed, or none (`[]`), for an app whose service
 *   already has its own values (a live Railway API) that a shared key would
 *   overwrite.
 *
 * Each app gets the shared keys and its own (its own win), prefix taken off.
 * The servers (Vercel's production variables, Railway's service) get all of
 * them, a Railway target with `names` only those (a second service, such as
 * an MCP beside the API, that needs one key); an iPhone or Android build
 * (Expo) gets only its `EXPO_PUBLIC_` keys and the names listed, and GitHub Actions only the names listed, so a server
 * secret never lands in an app's build. Nothing on a target is ever deleted.
 * A prefix with keys but no `<PREFIX>__SYNC`, or a key in `apps` with no
 * prefix, stops the run: a typo never sends a key nowhere, or somewhere else.
 *
 * Values move from API to API and are never printed: logs and results name
 * keys only. Vercel's variables carry a short hash of their value in their
 * comment, so an unchanged key isn't written again and a deploy happens only
 * when something changed (`--redeploy`).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const SEP = '__';
export const SYNC = 'SYNC';
export const SHARED_PROJECT = 'shared';
export const APPS_PROJECT = 'apps';
export const CONFIG = 'prd';

const DP = 'https://api.doppler.com/v3';
const VC = 'https://api.vercel.com';
const EXPO = 'https://api.expo.dev/graphql';
const RAILWAY = 'https://backboard.railway.com/graphql/v2';

/** An account's key, for setting apps up: never synced into an app. */
export const isSetupKey = (name) =>
  ['SUPABASE_ACCESS_TOKEN', 'VERCEL_TOKEN', 'EXPO_TOKEN', 'DOPPLER_TOKEN', 'REPO_ADMIN_TOKEN', 'GITHUB_TOKEN', 'RAILWAY_TOKEN'].includes(name) ||
  /SERVICE_ACCOUNT|PERSONAL_API_KEY|ADMIN_TOKEN/.test(name) ||
  name.startsWith('DOPPLER_');

/** The prefix for an app's slug: `strawberry-fields` → `STRAWBERRY_FIELDS`. */
export const prefixOf = (slug) => String(slug).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/** A short fingerprint of a value, kept in a Vercel variable's comment to skip unchanged ones. */
export const fingerprint = (value) => `doppler:${createHash('sha256').update(String(value)).digest('hex').slice(0, 16)}`;

/**
 * What each app gets, from the two configs' values: per app, its targets and,
 * per kind of target, the names and values it receives. Throws on a prefix
 * with no targets, a key with no prefix, or targets that aren't JSON.
 */
export function plan({ shared, apps, only }) {
  const sharedKeys = Object.fromEntries(Object.entries(shared).filter(([n]) => !isSetupKey(n)));
  const own = {};
  const targets = {};
  const problems = [];
  for (const [name, value] of Object.entries(apps)) {
    if (name.startsWith('DOPPLER_')) continue;
    const at = name.indexOf(SEP);
    if (at <= 0) {
      problems.push(`${name}: a key in ${APPS_PROJECT} needs its app's prefix (${'<PREFIX>'}${SEP}${name})`);
      continue;
    }
    const prefix = name.slice(0, at);
    const key = name.slice(at + SEP.length);
    if (key === SYNC) {
      try {
        targets[prefix] = JSON.parse(value);
      } catch {
        problems.push(`${name}: not JSON`);
      }
    } else (own[prefix] ??= {})[key] = value;
  }
  for (const prefix of Object.keys(own)) if (!targets[prefix]) problems.push(`${prefix}: keys in ${APPS_PROJECT} but no ${prefix}${SEP}${SYNC} saying where they go (a typo in a prefix?)`);
  const wanted = only?.length ? only.map(prefixOf) : Object.keys(targets);
  for (const p of wanted) if (!targets[p]) problems.push(`${p}: no ${p}${SEP}${SYNC} in ${APPS_PROJECT}`);
  if (problems.length) throw new Error(`Nothing synced:\n- ${problems.join('\n- ')}`);

  return wanted.sort().map((prefix) => {
    const t = targets[prefix];
    const takes = Array.isArray(t.shared) ? Object.fromEntries(Object.entries(sharedKeys).filter(([n]) => t.shared.includes(n))) : sharedKeys;
    const values = { ...takes, ...(own[prefix] ?? {}) };
    const pick = (names) => Object.fromEntries(Object.entries(values).filter(([n]) => names.includes(n)));
    return {
      prefix,
      server: values,
      vercel: [].concat(t.vercel ?? []),
      railway: [].concat(t.railway ?? []).map((r) => ({ ...r, values: Array.isArray(r.names) ? pick(r.names) : values })),
      expo: t.expo?.app ? { app: t.expo.app, values: { ...Object.fromEntries(Object.entries(values).filter(([n]) => n.startsWith('EXPO_PUBLIC_'))), ...pick(t.expo.names ?? []) } } : null,
      github: t.github?.repo ? { repo: t.github.repo, values: pick(t.github.names ?? []) } : null,
    };
  });
}

// ── The services ────────────────────────────────────────────────────────────

async function api(fetchImpl, url, { token, method = 'GET', body, headers = {} } = {}) {
  const res = await fetchImpl(url, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url.split('?')[0]} → ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

async function gql(fetchImpl, url, token, query, variables) {
  const r = await api(fetchImpl, url, { token, method: 'POST', body: { query, variables } });
  if (r.errors?.length) throw new Error(`${new URL(url).host}: ${r.errors.map((e) => e.message).join('; ')}`);
  return r.data;
}

/** A Doppler config's values (the only read of values: they go straight to the targets). */
export async function dopplerValues(fetchImpl, token, project) {
  const r = await api(fetchImpl, `${DP}/configs/config/secrets/download?project=${project}&config=${CONFIG}&format=json`, { token });
  return Object.fromEntries(Object.entries(r).filter(([n]) => !n.startsWith('DOPPLER_')));
}

/** Vercel: each key into the project's production variables, skipping those whose fingerprint matches. */
export async function toVercel(fetchImpl, token, { team, project }, values, { dryRun = false, redeploy = false } = {}) {
  const q = team ? `teamId=${team}` : '';
  const { envs = [] } = await api(fetchImpl, `${VC}/v9/projects/${encodeURIComponent(project)}/env?${q}`, { token });
  const set = [];
  const unchanged = [];
  for (const [key, value] of Object.entries(values)) {
    const mark = fingerprint(value);
    const existing = envs.find((e) => e.key === key && [].concat(e.target ?? []).includes('production'));
    if (existing?.comment === mark) {
      unchanged.push(key);
      continue;
    }
    set.push(key);
    if (dryRun) continue;
    if (existing) await api(fetchImpl, `${VC}/v9/projects/${encodeURIComponent(project)}/env/${existing.id}?${q}`, { token, method: 'PATCH', body: { value, comment: mark } });
    else await api(fetchImpl, `${VC}/v10/projects/${encodeURIComponent(project)}/env?${q}`, { token, method: 'POST', body: { key, value, type: 'sensitive', target: ['production'], comment: mark } });
  }
  let redeployed = false;
  if (set.length && redeploy && !dryRun) {
    const p = await api(fetchImpl, `${VC}/v9/projects/${encodeURIComponent(project)}?${q}`, { token });
    const { deployments = [] } = await api(fetchImpl, `${VC}/v6/deployments?projectId=${p.id}&target=production&state=READY&limit=1${q ? `&${q}` : ''}`, { token });
    if (deployments[0]) {
      await api(fetchImpl, `${VC}/v13/deployments?${q}`, { token, method: 'POST', body: { name: p.name, deploymentId: deployments[0].uid, target: 'production' } });
      redeployed = true;
    }
  }
  return { set, unchanged, redeployed };
}

/** Expo: each key into the app's production environment variables (secret, or public for EXPO_PUBLIC_). */
export async function toExpo(fetchImpl, token, { app }, values, { dryRun = false } = {}) {
  const data = await gql(fetchImpl, EXPO, token, `query($f: String!) { app { byFullName(fullName: $f) { id environmentVariables { id name environments } } } }`, { f: app });
  const found = data.app.byFullName;
  const set = Object.keys(values);
  if (dryRun) return { set, unchanged: [] };
  for (const [name, value] of Object.entries(values)) {
    const existing = found.environmentVariables.find((v) => v.name === name && (v.environments ?? []).includes('production'));
    if (existing) await gql(fetchImpl, EXPO, token, `mutation($d: UpdateEnvironmentVariableInput!) { environmentVariable { updateEnvironmentVariable(environmentVariableData: $d) { id } } }`, { d: { id: existing.id, value } });
    else
      await gql(fetchImpl, EXPO, token, `mutation($d: CreateEnvironmentVariableInput!, $a: ID!) { environmentVariable { createEnvironmentVariableForApp(environmentVariableData: $d, appId: $a) { id } } }`, {
        d: { name, value, environments: ['production'], visibility: name.startsWith('EXPO_PUBLIC_') ? 'PUBLIC' : 'SECRET' },
        a: found.id,
      });
  }
  return { set, unchanged: [] };
}

/** Railway: the changed keys onto the service, every other variable left alone. */
export async function toRailway(fetchImpl, token, { project, environment, service }, values, { dryRun = false, redeploy = false } = {}) {
  const data = await gql(fetchImpl, RAILWAY, token, `query($p: String!, $e: String!, $s: String) { variables(projectId: $p, environmentId: $e, serviceId: $s) }`, { p: project, e: environment, s: service });
  const now = data.variables ?? {};
  const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => now[k] !== v));
  const set = Object.keys(changed);
  const unchanged = Object.keys(values).filter((k) => !(k in changed));
  if (set.length && !dryRun)
    await gql(fetchImpl, RAILWAY, token, `mutation($i: VariableCollectionUpsertInput!) { variableCollectionUpsert(input: $i) }`, { i: { projectId: project, environmentId: environment, serviceId: service, variables: changed, replace: false, skipDeploys: !redeploy } });
  return { set, unchanged };
}

/** GitHub Actions: the listed keys as repository secrets, through `gh` with each value on its standard input. */
export function toGithub({ repo }, values, { dryRun = false, gh = (args, input) => execFileSync('gh', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }) } = {}) {
  const set = Object.keys(values);
  if (!dryRun) for (const [name, value] of Object.entries(values)) gh(['secret', 'set', name, '--repo', repo], value);
  return { set, unchanged: [] };
}

/**
 * Syncs every app (or those in `only`). Each target is done on its own, so one
 * failing (a token that can't reach it) is reported and the rest carry on.
 * Returns, per app and target, the names set and left unchanged, never values.
 */
export async function sync({ tokens, only, dryRun = false, redeploy = false, fetchImpl = fetch, gh, log = () => {} }) {
  if (!tokens.doppler) throw new Error('DOPPLER_TOKEN is needed: a personal token (dp.pt.), never pasted into a chat.');
  const [shared, apps] = await Promise.all([dopplerValues(fetchImpl, tokens.doppler, SHARED_PROJECT), dopplerValues(fetchImpl, tokens.doppler, APPS_PROJECT)]);
  const result = { ok: true, dryRun, apps: {} };
  for (const app of plan({ shared, apps, only })) {
    const out = (result.apps[app.prefix] = {});
    const step = async (label, token, tokenName, fn) => {
      if (!token) {
        out[label] = { error: `no ${tokenName}` };
        result.ok = false;
        return;
      }
      try {
        out[label] = await fn();
        log(`${app.prefix} → ${label}: ${out[label].set.length ? `set ${out[label].set.join(', ')}` : 'nothing changed'}${out[label].redeployed ? ' (redeployed)' : ''}`);
      } catch (e) {
        out[label] = { error: String(e.message).split('\n')[0] };
        result.ok = false;
        log(`${app.prefix} → ${label}: failed: ${out[label].error}`);
      }
    };
    for (const v of app.vercel) await step(`vercel ${v.project}`, tokens.vercel, 'VERCEL_TOKEN', () => toVercel(fetchImpl, tokens.vercel, v, app.server, { dryRun, redeploy }));
    for (const r of app.railway) await step(`railway ${r.service}`, tokens.railway, 'RAILWAY_TOKEN', () => toRailway(fetchImpl, tokens.railway, r, r.values, { dryRun, redeploy }));
    if (app.expo && Object.keys(app.expo.values).length) await step(`expo ${app.expo.app}`, tokens.expo, 'EXPO_TOKEN', () => toExpo(fetchImpl, tokens.expo, app.expo, app.expo.values, { dryRun }));
    if (app.github && Object.keys(app.github.values).length) await step(`github ${app.github.repo}`, 'gh', 'gh', async () => toGithub(app.github, app.github.values, { dryRun, gh }));
  }
  return result;
}
