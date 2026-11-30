/**
 * Set up app (scripts/setup-app.mjs): each step reads what is there and
 * changes only what is missing, so running it again changes nothing. Every
 * request is answered by a fake fetch; nothing leaves the machine.
 */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as setupScript from '../scripts/setup-app.mjs';

// The script is plain JavaScript; its options are read loosely here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const setup = setupScript as any;

type Call = { method: string; url: string; body?: unknown };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Answers each request from `routes` (first match on "METHOD url-part"), recording the calls. */
function fake(routes: [string, unknown][]) {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });
    const hit = routes.find(([key]) => { const [m, part] = key.split(' '); return m === method && url.includes(part); });
    if (!hit) return new Response('not found', { status: 404 });
    return new Response(JSON.stringify(hit[1]), { status: 200 });
  }) as typeof fetch;
  return calls;
}

const APP = { name: 'Trail', slug: 'trail', scheme: 'trail', owner: 'someone', bundleId: 'com.trail.app', androidPackage: 'com.trail.app', appleSignIn: false };

test('the database string is the Session pooler on 5432, with the password escaped', () => {
  const url = setup.poolerUrl([{ database_type: 'PRIMARY', db_user: 'postgres.abc', db_host: 'aws-0-eu-west-2.pooler.supabase.com', db_port: 6543, db_name: 'postgres' }], 'p@ss/w');
  assert.equal(url, 'postgresql://postgres.abc:p%40ss%2Fw@aws-0-eu-west-2.pooler.supabase.com:5432/postgres');
});

test('sign-in returns to the site and to the app by its scheme', () => {
  assert.deepEqual(setup.redirectUrls('https://trail.app/', 'trail'), ['https://trail.app/**', 'trail://**']);
  assert.deepEqual(setup.redirectUrls(undefined, 'trail'), ['trail://**']);
});

test('github: a ruleset already on is left alone; the merge buttons are set to rebase only', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-'));
  const file = path.join(dir, 'r.json');
  writeFileSync(file, JSON.stringify({ name: 'main: rebase only' }));
  const calls = fake([['GET /rulesets', [{ name: 'main: rebase only' }]], ['PATCH /repos/o/r', {}]]);
  await setup.github({ repo: 'o/r', token: 't', rulesetFile: file });
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0, 'no second ruleset');
  assert.deepEqual(calls.at(-1)!.body, { allow_merge_commit: false, allow_squash_merge: false, allow_rebase_merge: true, delete_branch_on_merge: true });
});

test('supabase: finds the project by name, sets sign-in, and makes a password only when Vercel needs one', async () => {
  const routes: [string, unknown][] = [
    ['GET /v1/projects/ref1/api-keys', [{ type: 'publishable', api_key: 'sb_publishable_x' }]],
    ['GET /v1/projects/ref1/config/database/pooler', [{ database_type: 'PRIMARY', db_user: 'postgres.ref1', db_host: 'h', db_name: 'postgres' }]],
    ['GET /v1/projects', [{ id: 'ref1', name: 'Trail' }]],
    ['PATCH /config/auth', {}],
    ['PATCH /database/password', {}],
  ];
  let calls = fake(routes);
  const kept = await setup.supabase({ token: 't', app: APP, site: 'https://trail.app', needDbUrl: false });
  assert.equal(kept.publishable, 'sb_publishable_x');
  assert.equal(kept.dbUrl, undefined);
  assert.ok(!calls.some((c) => c.url.includes('/database/password')), 'the password is left alone');
  assert.ok(!calls.some((c) => c.method === 'POST'), 'no project is made');
  assert.equal((calls.find((c) => c.url.includes('/config/auth'))!.body as { uri_allow_list: string }).uri_allow_list, 'https://trail.app/**,trail://**');

  calls = fake(routes);
  const fresh = await setup.supabase({ token: 't', app: APP, needDbUrl: true });
  assert.match(fresh.dbUrl, /^postgresql:\/\/postgres\.ref1:[^@]+@h:5432\/postgres$/);
  assert.ok(calls.some((c) => c.url.includes('/database/password')));
});

test('vercel: links only the shared variables not yet linked, then redeploys', async () => {
  const calls = fake([
    ['GET /v9/projects/trail/env', { envs: [{ key: 'SUPABASE_DB_URL' }] }],
    ['GET /v9/projects/trail', { id: 'prj1' }],
    ['GET /v9/projects/prj1/env', { envs: [{ key: 'SUPABASE_DB_URL' }] }],
    ['GET /v1/env', { data: [{ id: 'e1', key: 'ANTHROPIC_API_KEY', projectId: ['other'] }, { id: 'e2', key: 'RESEND_API_KEY', projectId: ['prj1'] }] }],
    ['PATCH /v1/env', { updated: [{ id: 'e1' }], failed: [] }],
    ['GET /v6/deployments', { deployments: [{ uid: 'dpl1' }] }],
    ['POST /v13/deployments', {}],
  ]);
  await setup.vercel({ token: 't', name: 'trail', set: { OWNER_EMAIL: { value: undefined } }, shared: ['ANTHROPIC_API_KEY', 'RESEND_API_KEY', 'MISSING'] });
  const patches = calls.filter((c) => c.method === 'PATCH');
  assert.deepEqual(patches.map((c) => c.url.split('?')[0]), ['https://api.vercel.com/v1/env']);
  assert.deepEqual(patches[0].body, { updates: { e1: { projectIdUpdates: { link: ['prj1'] } } } });
  assert.ok(!calls.some((c) => c.url.includes('/v10/projects')), 'no empty variable is written');
  assert.deepEqual(calls.find((c) => c.url.includes('/v13/deployments'))!.body, { name: 'trail', deploymentId: 'dpl1', target: 'production' });
});

test('vercel: a token that can\'t list the team\'s shared variables skips them, sets the rest and redeploys', async () => {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ method, url, body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined });
    if (method === 'GET' && url.includes('/v1/env')) return new Response('{"error":{"code":"forbidden"}}', { status: 403 });
    if (method === 'GET' && url.includes('/v9/projects/trail')) return new Response(JSON.stringify({ id: 'prj1' }), { status: 200 });
    if (method === 'GET' && url.includes('/v6/deployments')) return new Response(JSON.stringify({ deployments: [{ uid: 'dpl1' }] }), { status: 200 });
    return new Response(JSON.stringify({ envs: [] }), { status: 200 });
  }) as typeof fetch;
  await setup.vercel({ token: 't', name: 'trail', set: { SUPABASE_DB_URL: { value: 'postgresql://x', sensitive: true } }, shared: ['ANTHROPIC_API_KEY'] });
  assert.ok(calls.some((c) => c.method === 'POST' && c.url.includes('/v10/projects/prj1/env')), 'its own variables are set');
  assert.ok(!calls.some((c) => c.method === 'PATCH'), 'nothing is linked');
  assert.ok(calls.some((c) => c.url.includes('/v13/deployments')), 'production is redeployed');
});

test('App Store Connect tokens are ES256, for appstoreconnect-v1, signed by the key', async () => {
  const { generateKeyPairSync, verify } = await import('node:crypto');
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const token = setup.ascToken({ keyP8: privateKey.export({ type: 'pkcs8', format: 'pem' }), keyId: 'KEY1', issuerId: 'iss' });
  const [h, p, sig] = token.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url').toString()), { alg: 'ES256', kid: 'KEY1', typ: 'JWT' });
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  assert.equal(payload.aud, 'appstoreconnect-v1');
  assert.ok(payload.exp - payload.iat <= 1200, 'Apple refuses a token over 20 minutes');
  assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
});

// ── Expo: the push key ──

/** Expo's GraphQL, faked by what each query or mutation asks for. */
function fakeExpo(answers: { pushKeys: { id: string; keyIdentifier: string; team: string }[] }) {
  const calls: { query: string; variables: Record<string, unknown> }[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit = {}) => {
    const { query, variables } = JSON.parse(String(init.body));
    calls.push({ query, variables });
    const data = query.includes('applePushKeysPaginated')
      ? { account: { byName: { applePushKeysPaginated: { edges: answers.pushKeys.map((k) => ({ node: { id: k.id, keyIdentifier: k.keyIdentifier, appleTeam: { appleTeamIdentifier: k.team } } })) } } } }
      : { iosAppCredentials: { setPushKey: { id: variables.c } } };
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as typeof fetch;
  return calls;
}

test('expo: the account’s push key for the same Apple team is assigned to the app', async () => {
  const calls = fakeExpo({ pushKeys: [{ id: 'k-other', keyIdentifier: 'OTHER', team: 'TEAM2' }, { id: 'k1', keyIdentifier: 'KEY1', team: 'TEAM1' }] });
  const out = await printed(async () => assert.equal(await setup.expoPushKey({ token: 't', owner: 'acme', credentialsId: 'cred1', teamId: 'TEAM1' }), 'KEY1'));
  const set = calls.find((c) => c.query.includes('setPushKey'))!;
  assert.deepEqual(set.variables, { c: 'cred1', k: 'k1' });
  assert.match(out, /push key KEY1 assigned/);
});

test('expo: with no push key on the account for the team, it says how to add one and assigns nothing', async () => {
  const calls = fakeExpo({ pushKeys: [{ id: 'k-other', keyIdentifier: 'OTHER', team: 'TEAM2' }] });
  const out = await printed(async () => assert.equal(await setup.expoPushKey({ token: 't', owner: 'acme', credentialsId: 'cred1', teamId: 'TEAM1' }), null));
  assert.ok(!calls.some((c) => c.query.includes('setPushKey')));
  assert.match(out, /eas-cli credentials/);
});

// ── Doppler ──────────────────────────────────────────────────────────────────

const VALUE = 'sk-ant-FAKE_VALUE_4b1d';
const DOPPLER_ARGS = { token: 't', project: 'trail', vercelToken: 'v', vercelTeam: 'team_1', vercelName: 'trail', vercelId: 'prj1' };
const INTEGRATION = { slug: 'int-vercel', type: 'vercel', enabled: true, syncs: [] as unknown[] };
/** Doppler's endpoints that answer with values: the step must never call one to read. */
const readsValues = (c: Call) => c.method === 'GET' && /\/configs\/config\/secrets?(\?|\/download|$)/.test(c.url);

/** Runs fn with console.log captured, returning what it printed. */
async function printed(fn: () => Promise<unknown>) {
  const lines: string[] = [];
  const real = console.log;
  console.log = (...a: unknown[]) => { lines.push(a.join(' ')); };
  try { await fn(); } finally { console.log = real; }
  return lines.join('\n');
}

test('doppler: makes the project, names its own keys, references the shared ones, unlinks the team variable, then syncs', async () => {
  const calls = fake([
    ['POST /v3/projects', { project: { slug: 'trail' } }],
    ['GET names?project=shared', { names: ['SLACK_WEBHOOK_URL', 'RESEND_API_KEY'] }],
    ['GET names?project=trail', { names: [] }],
    // Doppler answers a write with the config's values: it must be dropped unread.
    ['POST /v3/configs/config/secrets', { secrets: { ANTHROPIC_API_KEY: { raw: VALUE, computed: VALUE } } }],
    ['GET /v3/integrations', { integrations: [INTEGRATION, { slug: 'int-railway', type: 'railway', syncs: [] }] }],
    ['GET /v1/env', { data: [{ id: 'e1', key: 'SLACK_WEBHOOK_URL', projectId: ['prj1', 'other'] }, { id: 'e2', key: 'SLACK_WEBHOOK_URL', projectId: ['other'] }, { id: 'e3', key: 'MAPBOX_TOKEN', projectId: ['prj1'] }] }],
    ['PATCH /v1/env', { updated: [{ id: 'e1' }], failed: [] }],
    ['POST /v3/configs/config/syncs', { sync: { slug: 's1' } }],
  ]);
  let result: { names: string[]; synced: boolean } | undefined;
  const out = await printed(async () => { result = await setup.doppler(DOPPLER_ARGS); });
  assert.ok(calls.some((c) => c.method === 'POST' && c.url.endsWith('/v3/projects')), 'the project is made');
  const write = calls.find((c) => c.url.endsWith('/v3/configs/config/secrets'))!;
  assert.deepEqual(write.body, { project: 'trail', config: 'prd', secrets: {
    ANTHROPIC_API_KEY: '',
    SLACK_WEBHOOK_URL: '${shared.prd.SLACK_WEBHOOK_URL}',
    RESEND_API_KEY: '${shared.prd.RESEND_API_KEY}',
  } });
  const patches = calls.filter((c) => c.method === 'PATCH');
  assert.deepEqual(patches.map((c) => c.body), [{ updates: { e1: { projectIdUpdates: { unlink: ['prj1'] } } } }], 'only the clashing variable linked to this project');
  const sync = calls.findIndex((c) => c.url.includes('/configs/config/syncs'));
  assert.ok(calls.findIndex((c) => c.method === 'PATCH') < sync, 'unlinked before the sync');
  assert.match(calls[sync].url, /project=trail&config=prd/);
  assert.deepEqual(calls[sync].body, { integration: 'int-vercel', import_option: 'prefer_integration', data: { team_id: 'team_1', project_id: 'prj1', target_id: 'production', variable_type: 'sensitive' } });
  assert.equal(result!.synced, true);
  assert.deepEqual(result!.names.sort(), ['ANTHROPIC_API_KEY', 'RESEND_API_KEY', 'SLACK_WEBHOOK_URL']);
  assert.ok(!calls.some(readsValues), 'only names are read');
  assert.ok(!out.includes(VALUE) && !JSON.stringify(result).includes(VALUE), 'the write\'s answer is never kept or printed');
});

test('doppler: an account\'s key is never referenced into the app, one already there is taken out, and a 403 on the team\'s variables still syncs', async () => {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ method, url, body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined });
    const ok = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
    if (url.includes('names?project=shared')) return ok({ names: ['SLACK_WEBHOOK_URL', 'SUPABASE_ACCESS_TOKEN', 'FIREBASE_SERVICE_ACCOUNT'] });
    if (url.includes('names?project=trail')) return ok({ names: ['SUPABASE_ACCESS_TOKEN'] });
    if (url.includes('/v3/integrations')) return ok({ integrations: [INTEGRATION] });
    if (method === 'GET' && url.includes('/v1/env')) return new Response('{"error":{"code":"forbidden"}}', { status: 403 });
    return ok({});
  }) as typeof fetch;
  const result = await setup.doppler(DOPPLER_ARGS);
  const del = calls.filter((c) => c.method === 'DELETE');
  assert.equal(del.length, 1);
  assert.match(del[0]!.url, /\/v3\/configs\/config\/secret\?project=trail&config=prd&name=SUPABASE_ACCESS_TOKEN$/);
  const write = calls.find((c) => c.url.endsWith('/v3/configs/config/secrets'))!;
  assert.deepEqual(write.body, { project: 'trail', config: 'prd', secrets: { ANTHROPIC_API_KEY: '', SLACK_WEBHOOK_URL: '${shared.prd.SLACK_WEBHOOK_URL}' } });
  assert.ok(calls.findIndex((c) => c.method === 'DELETE') < calls.findIndex((c) => c.url.includes('/configs/config/syncs')), 'taken out before the sync');
  assert.equal(result.synced, true);
  assert.ok(!result.names.includes('SUPABASE_ACCESS_TOKEN'));
  assert.ok(!calls.some(readsValues));
});

test('doppler: an app key the Vercel team already gives the app is left there, never named empty, unlinked or synced over', async () => {
  const calls = fake([
    ['POST /v3/projects', { project: { slug: 'trail' } }],
    ['GET names?project=shared', { names: ['SLACK_WEBHOOK_URL'] }],
    ['GET names?project=trail', { names: [] }],
    ['POST /v3/configs/config/secrets', {}],
    ['GET /v3/integrations', { integrations: [INTEGRATION] }],
    ['GET /v1/env', { data: [{ id: 'e9', key: 'ANTHROPIC_API_KEY', projectId: ['prj1'] }] }],
    ['POST /v3/configs/config/syncs', { sync: { slug: 's1' } }],
  ]);
  let result: { names: string[] } | undefined;
  const out = await printed(async () => { result = await setup.doppler(DOPPLER_ARGS); });
  const write = calls.find((c) => c.url.endsWith('/v3/configs/config/secrets'))!;
  assert.deepEqual((write.body as { secrets: unknown }).secrets, { SLACK_WEBHOOK_URL: '${shared.prd.SLACK_WEBHOOK_URL}' }, 'the AI key isn’t named empty');
  assert.ok(!calls.some((c) => c.method === 'PATCH'), 'nor unlinked from the team');
  assert.ok(!result!.names.includes('ANTHROPIC_API_KEY'));
  assert.match(out, /ANTHROPIC_API_KEY: left on the Vercel team/);
});

test('doppler: a plan with no syncs left says what to do', () => {
  const hint = setup.hintFor('doppler', 'POST https://api.doppler.com/v3/configs/config/syncs → 400 {"messages":["Your workplace has reached its limit of 5 config syncs."],"data":{"code":"limitError"}}');
  assert.match(hint, /Team plan/);
  assert.match(hint, /delete a sync/);
});

test('doppler: a second run changes nothing', async () => {
  const calls = fake([
    ['GET /v3/projects/project', { project: { slug: 'trail' } }],
    ['GET names?project=shared', { names: ['SLACK_WEBHOOK_URL'] }],
    ['GET names?project=trail', { names: ['ANTHROPIC_API_KEY', 'SLACK_WEBHOOK_URL'] }],
    ['GET /v3/integrations', { integrations: [{ ...INTEGRATION, syncs: [{ project: 'trail', config: 'prd', description: 'trail / Production / Secret', status: 'synced', lastSyncedAt: '2026-11-25T15:46:56Z' }] }] }],
  ]);
  const result = await setup.doppler(DOPPLER_ARGS);
  assert.deepEqual(calls.filter((c) => c.method !== 'GET'), [], 'no write');
  assert.equal(result.synced, false);
  assert.ok(!calls.some(readsValues));
});

test('doppler: without Vercel it names the keys and makes no sync; the vercel step leaves Doppler\'s names alone', async () => {
  let calls = fake([
    ['GET /v3/projects/project', {}],
    ['GET names?project=shared', { names: [] }],
    ['GET names?project=trail', { names: [] }],
    ['POST /v3/configs/config/secrets', {}],
  ]);
  const result = await setup.doppler({ token: 't', project: 'trail', appSecrets: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'] });
  assert.deepEqual(calls.find((c) => c.method === 'POST')!.body, { project: 'trail', config: 'prd', secrets: { ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '' } });
  assert.ok(!calls.some((c) => c.url.includes('/integrations') || c.url.includes('vercel.com')), 'no sync');
  assert.equal(result.synced, false);

  calls = fake([
    ['GET /v9/projects/trail/env', { envs: [] }],
    ['GET /v9/projects/trail', { id: 'prj1' }],
    ['GET /v9/projects/prj1/env', { envs: [] }],
    ['GET /v1/env', { data: [{ id: 'e1', key: 'ANTHROPIC_API_KEY', projectId: [] }, { id: 'e2', key: 'RESEND_API_KEY', projectId: [] }] }],
    ['PATCH /v1/env', { updated: [], failed: [] }],
    ['GET /v6/deployments', { deployments: [{ uid: 'dpl1' }] }],
    ['POST /v13/deployments', {}],
  ]);
  await setup.vercel({ token: 't', name: 'trail', shared: ['ANTHROPIC_API_KEY', 'RESEND_API_KEY'], fromDoppler: ['ANTHROPIC_API_KEY'], redeploy: true });
  assert.deepEqual(calls.filter((c) => c.method === 'PATCH').map((c) => c.body), [{ updates: { e2: { projectIdUpdates: { link: ['prj1'] } } } }], 'only the name Doppler doesn\'t sync is linked');
  assert.ok(calls.some((c) => c.url.includes('/v13/deployments')), 'a new sync redeploys production');
});

test('the App Store profile: the certificate both Expo and Apple hold, the latest, and the capabilities the build asks for', async () => {
  const { pickCertificate, capabilitiesFor } = await import('../scripts/setup-app.mjs');
  const expo = [{ id: 'e1', serialNumber: 'aa11', validityNotAfter: '2027-01-01' }, { id: 'e2', serialNumber: 'BB22', validityNotAfter: '2027-06-01' }, { id: 'e3', serialNumber: 'CC33', validityNotAfter: '2028-01-01' }];
  const apple = [{ id: 'a1', attributes: { serialNumber: 'AA11' } }, { id: 'a2', attributes: { serialNumber: 'bb22' } }];
  assert.deepEqual(pickCertificate(expo, apple), { expo: expo[1], apple: apple[1] }, 'the latest to expire that Apple still has; never one Apple revoked');
  assert.equal(pickCertificate(expo, []), null);
  assert.deepEqual(capabilitiesFor({ appleSignIn: false }).map((c: any) => c.capabilityType), ['PUSH_NOTIFICATIONS']);
  assert.deepEqual(capabilitiesFor({ appleSignIn: true }).map((c: any) => c.capabilityType), ['PUSH_NOTIFICATIONS', 'APPLE_ID_AUTH']);
});

test('a step that fails for the wrong kind of token says which token it needs', () => {
  assert.match(setup.hintFor('supabase', 'GET https://api.supabase.com/v1/projects → 401 {"message":"JWT could not be decoded"}'), /sbp_/);
  assert.match(setup.hintFor('vercel', 'GET https://api.vercel.com/v9/projects/x → 403 {}'), /scoped to the team/);
  assert.match(setup.hintFor('doppler', 'GET https://api.doppler.com/v3/me → 401 {}'), /dp\.pt\./);
  assert.equal(setup.hintFor('supabase', 'GET … → 500 {}'), '', 'no guess at anything else');
});
