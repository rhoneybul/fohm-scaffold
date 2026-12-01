/** fohm-scaffold sync (lib/sync.mjs): Doppler to each app's Vercel, Railway, Expo and GitHub. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fingerprint, plan, prefixOf, sync, toExpo, toRailway, toVercel } from '../lib/sync.mjs';

const SHARED = { RESEND_API_KEY: 're_shared', SLACK_WEBHOOK_URL: 'https://hooks/shared', VERCEL_TOKEN: 'vc_setup', EXPO_TOKEN: 'expo_setup', DOPPLER_PROJECT: 'shared' };
const TARGETS = { vercel: [{ team: 'team_1', project: 'trail' }], expo: { app: '@acme/trail', names: ['SENTRY_AUTH_TOKEN'] }, github: { repo: 'acme/trail', names: ['CI_KEY'] } };
const APPS = {
  TRAIL__SYNC: JSON.stringify(TARGETS),
  TRAIL__ANTHROPIC_API_KEY: 'sk-ant-trail',
  TRAIL__RESEND_API_KEY: 're_trail_own',
  TRAIL__EXPO_PUBLIC_MAP_TOKEN: 'pk.trail',
  TRAIL__SENTRY_AUTH_TOKEN: 'sntrys_trail',
  TRAIL__CI_KEY: 'ci_trail',
  OTHER__SYNC: JSON.stringify({ vercel: [{ project: 'other' }] }),
  OTHER__ANTHROPIC_API_KEY: 'sk-ant-other',
};
const ALL_VALUES = [...Object.values(SHARED), ...Object.values(APPS).filter((v) => !v.startsWith('{'))];

test('a prefix is the slug in capitals, other characters as one underscore', () => {
  assert.equal(prefixOf('aulo'), 'AULO');
  assert.equal(prefixOf('strawberry-fields'), 'STRAWBERRY_FIELDS');
  assert.equal(prefixOf('portfolio site web'), 'PORTFOLIO_SITE_WEB');
});

test('each app gets the shared keys and its own, prefix off, its own winning; never an account key or another app’s', () => {
  const [other, trail] = plan({ shared: SHARED, apps: APPS });
  assert.equal(trail.prefix, 'TRAIL');
  assert.deepEqual(trail.server, { RESEND_API_KEY: 're_trail_own', SLACK_WEBHOOK_URL: 'https://hooks/shared', ANTHROPIC_API_KEY: 'sk-ant-trail', EXPO_PUBLIC_MAP_TOKEN: 'pk.trail', SENTRY_AUTH_TOKEN: 'sntrys_trail', CI_KEY: 'ci_trail' });
  assert.deepEqual(other.server, { RESEND_API_KEY: 're_shared', SLACK_WEBHOOK_URL: 'https://hooks/shared', ANTHROPIC_API_KEY: 'sk-ant-other' });
  assert.deepEqual(trail.vercel, TARGETS.vercel);
});

test('an app takes only the shared keys it lists, or none, so a live service\'s own values are never overwritten', () => {
  const apps = { LIVE__SYNC: JSON.stringify({ railway: [{ project: 'p', environment: 'e', service: 's' }], shared: ['SLACK_WEBHOOK_URL'] }), LIVE__PARTNER_KEY: 'pk', NONE__SYNC: JSON.stringify({ railway: [], shared: [] }), NONE__X: 'x' };
  const [live, none] = plan({ shared: SHARED, apps });
  assert.deepEqual(live.server, { SLACK_WEBHOOK_URL: 'https://hooks/shared', PARTNER_KEY: 'pk' });
  assert.deepEqual(none.server, { X: 'x' });
});

test('a Railway target with names gets only those, so a second service of an app never takes keys it has no use for', () => {
  const apps = { LIVE__SYNC: JSON.stringify({ railway: [{ project: 'p', environment: 'e', service: 'api' }, { project: 'p', environment: 'e', service: 'mcp', names: ['POSTHOG_API_KEY'] }], shared: [] }), LIVE__PARTNER_KEY: 'pk', LIVE__POSTHOG_API_KEY: 'phc_live' };
  const [api, mcp] = plan({ shared: SHARED, apps })[0].railway;
  assert.deepEqual(api.values, { PARTNER_KEY: 'pk', POSTHOG_API_KEY: 'phc_live' });
  assert.deepEqual(mcp.values, { POSTHOG_API_KEY: 'phc_live' });
});

test('a build (Expo) gets only its EXPO_PUBLIC_ keys and the names listed; GitHub only the names listed', () => {
  const trail = plan({ shared: SHARED, apps: APPS, only: ['trail'] })[0];
  assert.deepEqual(trail.expo, { app: '@acme/trail', values: { EXPO_PUBLIC_MAP_TOKEN: 'pk.trail', SENTRY_AUTH_TOKEN: 'sntrys_trail' } });
  assert.deepEqual(trail.github, { repo: 'acme/trail', values: { CI_KEY: 'ci_trail' } });
});

test('a key with no prefix, a prefix with no targets, targets that aren’t JSON or an app asked for that isn’t there stop the run', () => {
  assert.throws(() => plan({ shared: {}, apps: { ...APPS, LOOSE_KEY: 'x' } }), /LOOSE_KEY: a key in apps needs its app's prefix/);
  assert.throws(() => plan({ shared: {}, apps: { ...APPS, TRIAL__ANTHROPIC_API_KEY: 'x' } }), /TRIAL: keys in apps but no TRIAL__SYNC/);
  assert.throws(() => plan({ shared: {}, apps: { ...APPS, TRAIL__SYNC: '{nope' } }), /TRAIL__SYNC: not JSON/);
  assert.throws(() => plan({ shared: {}, apps: APPS, only: ['ghost'] }), /GHOST: no GHOST__SYNC/);
});

/** A fake fetch: each call recorded, answered by the first route whose method and URL part match. */
function fake(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });
    const hit = routes.find(([key, match]) => {
      const [m, part] = key.split(' ');
      return m === method && url.includes(part) && (!match || match(body));
    });
    if (!hit) return new Response('not found', { status: 404 });
    const answer = typeof hit[2] === 'function' ? hit[2](body) : hit[2];
    return new Response(JSON.stringify(answer), { status: 200 });
  };
  return { calls, fetchImpl };
}

test('vercel: an unchanged key isn’t written; a changed one is patched in place; a new one is made sensitive, production only; a deploy only when something changed', async () => {
  const { calls, fetchImpl } = fake([
    ['GET /v9/projects/trail/env', null, { envs: [
      { id: 'e1', key: 'SLACK_WEBHOOK_URL', target: ['production'], comment: fingerprint('https://hooks/shared') },
      { id: 'e2', key: 'RESEND_API_KEY', target: ['production', 'preview'], comment: fingerprint('old') },
    ] }],
    ['PATCH /env/e2', null, {}],
    ['POST /v10/projects/trail/env', null, {}],
    ['GET /v9/projects/trail?', null, { id: 'prj1', name: 'trail' }],
    ['GET /v6/deployments', null, { deployments: [{ uid: 'dpl1' }] }],
    ['POST /v13/deployments', null, {}],
  ]);
  const r = await toVercel(fetchImpl, 't', { team: 'team_1', project: 'trail' }, { SLACK_WEBHOOK_URL: 'https://hooks/shared', RESEND_API_KEY: 're_new', ANTHROPIC_API_KEY: 'sk' }, { redeploy: true });
  assert.deepEqual(r, { set: ['RESEND_API_KEY', 'ANTHROPIC_API_KEY'], unchanged: ['SLACK_WEBHOOK_URL'], redeployed: true });
  assert.deepEqual(calls.find((c) => c.method === 'PATCH').body, { value: 're_new', comment: fingerprint('re_new') });
  assert.deepEqual(calls.find((c) => c.url.includes('/v10/')).body, { key: 'ANTHROPIC_API_KEY', value: 'sk', type: 'sensitive', target: ['production'], comment: fingerprint('sk') });
  assert.ok(calls.find((c) => c.url.includes('/v13/deployments')));

  const quiet = fake([['GET /v9/projects/trail/env', null, { envs: [{ id: 'e1', key: 'A', target: ['production'], comment: fingerprint('1') }] }]]);
  assert.deepEqual(await toVercel(quiet.fetchImpl, 't', { project: 'trail' }, { A: '1' }, { redeploy: true }), { set: [], unchanged: ['A'], redeployed: false });
  assert.equal(quiet.calls.length, 1, 'nothing written, nothing deployed');
});

test('vercel: a dry run reads and writes nothing', async () => {
  const { calls, fetchImpl } = fake([['GET /v9/projects/trail/env', null, { envs: [] }]]);
  assert.deepEqual((await toVercel(fetchImpl, 't', { project: 'trail' }, { A: '1' }, { dryRun: true, redeploy: true })).set, ['A']);
  assert.ok(calls.every((c) => c.method === 'GET'));
});

test('expo: an existing production variable is updated, a new one made: secret, or public for EXPO_PUBLIC_', async () => {
  const { calls, fetchImpl } = fake([
    ['POST graphql', (b) => b.query.startsWith('query'), { data: { app: { byFullName: { id: 'app1', environmentVariables: [{ id: 'v1', name: 'SENTRY_AUTH_TOKEN', environments: ['production'] }] } } } }],
    ['POST graphql', () => true, { data: { environmentVariable: { ok: { id: 'x' } } } }],
  ]);
  await toExpo(fetchImpl, 't', { app: '@acme/trail' }, { SENTRY_AUTH_TOKEN: 'new', EXPO_PUBLIC_MAP_TOKEN: 'pk' });
  const mutations = calls.filter((c) => c.body.query.startsWith('mutation'));
  assert.deepEqual(mutations[0].body.variables, { d: { id: 'v1', value: 'new' } });
  assert.deepEqual(mutations[1].body.variables, { d: { name: 'EXPO_PUBLIC_MAP_TOKEN', value: 'pk', environments: ['production'], visibility: 'PUBLIC' }, a: 'app1' });
});

test('railway: only the changed keys are upserted, every other variable kept, no deploy unless asked', async () => {
  const { calls, fetchImpl } = fake([
    ['POST graphql', (b) => b.query.startsWith('query'), { data: { variables: { SLACK_WEBHOOK_URL: 'same', DATABASE_URL: 'theirs' } } }],
    ['POST graphql', () => true, { data: { variableCollectionUpsert: true } }],
  ]);
  const r = await toRailway(fetchImpl, 't', { project: 'p', environment: 'e', service: 's' }, { SLACK_WEBHOOK_URL: 'same', RESEND_API_KEY: 'new' });
  assert.deepEqual(r, { set: ['RESEND_API_KEY'], unchanged: ['SLACK_WEBHOOK_URL'] });
  assert.deepEqual(calls[1].body.variables.i, { projectId: 'p', environmentId: 'e', serviceId: 's', variables: { RESEND_API_KEY: 'new' }, replace: false, skipDeploys: true });
});

test('sync: every app to every target, names only in what it says; a target without its token fails alone', async () => {
  const { fetchImpl } = fake([
    ['GET project=shared', null, SHARED],
    ['GET project=apps', null, APPS],
    ['GET /env?', null, { envs: [] }],
    ['POST /v10/projects', null, {}],
    ['POST graphql', (b) => b.query.startsWith('query'), { data: { app: { byFullName: { id: 'app1', environmentVariables: [] } } } }],
    ['POST graphql', () => true, { data: { environmentVariable: { ok: true } } }],
  ]);
  const lines = [];
  const ghCalls = [];
  const r = await sync({ tokens: { doppler: 'd', vercel: 'v' }, fetchImpl, gh: (args, input) => ghCalls.push([args, input]), log: (l) => lines.push(l) });
  assert.equal(r.ok, false, 'expo had no token');
  assert.deepEqual(r.apps.TRAIL['expo @acme/trail'], { error: 'no EXPO_TOKEN' });
  assert.deepEqual(r.apps.TRAIL['vercel trail'].set.sort(), ['ANTHROPIC_API_KEY', 'CI_KEY', 'EXPO_PUBLIC_MAP_TOKEN', 'RESEND_API_KEY', 'SENTRY_AUTH_TOKEN', 'SLACK_WEBHOOK_URL']);
  assert.deepEqual(r.apps.OTHER['vercel other'].set.sort(), ['ANTHROPIC_API_KEY', 'RESEND_API_KEY', 'SLACK_WEBHOOK_URL']);
  assert.deepEqual(ghCalls, [[['secret', 'set', 'CI_KEY', '--repo', 'acme/trail'], 'ci_trail']], 'GitHub gets its value on standard input, its listed name only');
  const said = JSON.stringify(r) + lines.join('\n');
  for (const value of ALL_VALUES) assert.ok(!said.includes(value), `a value was printed: ${value}`);
});

test('sync: without a Doppler token, nothing starts', async () => {
  await assert.rejects(() => sync({ tokens: {} }), /DOPPLER_TOKEN/);
});
