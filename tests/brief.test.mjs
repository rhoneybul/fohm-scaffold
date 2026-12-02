/** `new --from`: an app made from the app builder's brief.json, with no flags retyped. Plain Node: npm test. */
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

import { BRIEF_KIND, NOTES_HEADING, parseBrief, readBrief } from '../lib/brief.mjs';

const run = promisify(execFile);
const CLI = path.join(import.meta.dirname, '..', 'bin', 'fohm-scaffold.mjs');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fohm-brief-'));
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');

// What the app builder's /app-builder/submissions/<id>/brief.json serves.
const BRIEF = {
  fohm: BRIEF_KIND,
  version: 1,
  options: {
    name: 'Tide Pool',
    idea: 'A pocket surf coach for beginners, between lessons.',
    business: 'A Cornwall surf school.',
    kind: 'coaching',
    coach: 'yes',
    routes: 'no',
    inspiration: 'Runna, Strava',
    tagline: 'Surf more between lessons.',
    memberWord: 'surfer',
    ownerWord: 'coach',
    operator: 'Tide Pool',
    supportEmail: 'support@example.com',
    bundleId: 'com.example.tidepool',
    accent: '#1B5E9A',
    email: 'someone@example.com',
    nameSure: 'no',
  },
  answers: { template: 'aluzam', photo: 'https://upload.wikimedia.org/x.jpg' },
  brief: 'I want to make a new app with fohm-scaffold.\n\n## The app\n\n- **What is the app called?** Tide Pool\n',
};

const writeBrief = (data = BRIEF) => {
  const f = path.join(tmp(), 'brief.json');
  fs.writeFileSync(f, JSON.stringify(data));
  return f;
};

test('a brief gives new only the options it takes', () => {
  const { input } = parseBrief(BRIEF);
  assert.equal(input.name, 'Tide Pool');
  assert.equal(input.memberWord, 'surfer');
  assert.equal(input.email, undefined, 'the visitor’s email is not an option of new');
  assert.equal(input.nameSure, undefined);
});

test('anything that is not a version 1 brief is refused, saying why', () => {
  assert.throws(() => parseBrief({ name: 'X' }), /isn't an app builder brief/);
  assert.throws(() => parseBrief({ ...BRIEF, version: 2 }), /version 2/);
});

test('new --from a file makes the app, keeps the brief, and flags given win', () => {
  const dir = path.join(tmp(), 'tide');
  const out = execFileSync('node', [CLI, 'new', dir, '--from', writeBrief(), '--domain', 'tidepool.app', '--no-git', '--no-install', '--json'], { encoding: 'utf8' });
  const r = JSON.parse(out);
  assert.equal(r.ok, true);
  assert.equal(r.brief, 'docs/BRIEF.md');
  assert.match(r.next, /docs\/BRIEF\.md/);
  assert.equal(r.options.domain, 'tidepool.app', 'a flag beside --from is added');
  assert.equal(r.options.bundleId, 'com.example.tidepool', 'the brief’s app id is kept');
  assert.equal(JSON.parse(read(dir, 'app.json')).expo.name, 'Tide Pool');
  assert.match(read(dir, 'src/lib/brand.ts'), /memberWord: 'surfer'/);
  assert.match(read(dir, 'src/lib/theme.ts'), /#1B5E9A/i);
  const kept = read(dir, 'docs/BRIEF.md');
  assert.match(kept, /^# Tide Pool: the brief/);
  assert.match(kept, /What is the app called\?\*\* Tide Pool/);
});

test('new --from a link, with the folder left to the slug', async () => {
  const server = http.createServer((req, res) => {
    if (req.url !== '/brief.json') return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(BRIEF));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}/brief.json`;
  try {
    assert.equal((await readBrief(url)).input.name, 'Tide Pool');
    await assert.rejects(readBrief(url.replace('brief', 'nope')), /404/);
    const cwd = tmp();
    const { stdout } = await run('node', [CLI, 'new', '--from', url, '--no-git', '--no-install', '--json'], { cwd });
    const r = JSON.parse(stdout);
    assert.equal(r.ok, true);
    assert.equal(r.dir, path.join(fs.realpathSync(cwd), 'tide-pool'));
    assert.ok(fs.existsSync(path.join(r.dir, 'docs', 'BRIEF.md')));
  } finally {
    server.close();
  }
});

test('new --from with nothing after it says what it needs', () => {
  const r = spawnSync('node', [CLI, 'new', path.join(tmp(), 'x'), '--from', '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /--from needs a link or a file/);
});

// The prototype the owner tapped through, and their notes on it: what the brief.json carries since the builder's notes work.
const WITH_PROTOTYPE = {
  ...BRIEF,
  prototype: 'https://example.invalid/app-builder/submissions/x/prototype?k=1',
  plan: {
    summary: 'A surf coach between lessons.',
    decisions: ['Tabs at the foot.'],
    units: [
      { id: 'onboarding', title: 'Onboarding', frame: 'phone', shows: 'Joining a school.' },
      { id: 'dash', title: 'Dashboard', frame: 'laptop', shows: 'Every surfer.' },
    ],
  },
  screens: [
    { id: 'join', title: 'Join your school', unit: 'onboarding', frame: 'phone' },
    { id: 'level', title: 'Your level', unit: 'onboarding', frame: 'phone' },
    { id: 'surfers', title: 'Surfers', unit: 'dash', frame: 'laptop' },
  ],
  notes: [
    { screen: 'join', title: 'Join your school', text: 'Use a <b>coach code</b> here' },
    { title: 'The prototype', text: 'Less orange overall' },
    { screen: 'level', title: 'Your level', text: 'Ages < 10 and > 5 only' },
  ],
};

test('the brief keeps the prototype and every note, clean', () => {
  const b = parseBrief(WITH_PROTOTYPE);
  assert.equal(b.notes.length, 3);
  assert.equal(b.notes[2].text, 'Ages < 10 and > 5 only', 'a < or > in a sentence is kept');
  assert.equal(b.notes[0].text, 'Use a coach code here', 'no markup from a note');
  assert.equal(b.screens.length, 3);
  assert.equal(b.plan.units[1].id, 'dash');
  assert.equal(parseBrief(BRIEF).notes.length, 0, 'a brief from before notes still reads');
});

test('new --from keeps the prototype and the owner’s notes as docs/PROTOTYPE.md, each a box to tick', () => {
  const dir = path.join(tmp(), 'tide');
  const r = JSON.parse(execFileSync('node', [CLI, 'new', dir, '--from', writeBrief(WITH_PROTOTYPE), '--no-git', '--no-install', '--json'], { encoding: 'utf8' }));
  assert.equal(r.prototype, 'docs/PROTOTYPE.md');
  assert.match(r.next, /docs\/PROTOTYPE\.md/);
  const md = read(dir, 'docs/PROTOTYPE.md');
  assert.match(md, new RegExp(`## ${NOTES_HEADING}`));
  assert.match(md, /- \[ \] \*\*Join your school\*\* \(screen `join`\): Use a coach code here/);
  assert.match(md, /- \[ \] \*\*The prototype\*\*: Less orange overall/);
  assert.match(md, /Join your school \(`join`\)\. \*\*Note:\*\* Use a coach code here/);
  assert.match(md, /Your level \(`level`\)\. \*\*Note:\*\* Ages < 10 and > 5 only/);
  assert.match(md, /The owner isn't asked to approve the prototype while a box is open/);
  assert.ok(!fs.existsSync(path.join(dir, 'docs', 'prototype')), 'a link it couldn’t fetch leaves no pages, and nothing fails');
});

test('a brief without a prototype or notes makes no docs/PROTOTYPE.md', () => {
  const dir = path.join(tmp(), 'tide');
  const r = JSON.parse(execFileSync('node', [CLI, 'new', dir, '--from', writeBrief(), '--no-git', '--no-install', '--json'], { encoding: 'utf8' }));
  assert.equal(r.prototype, undefined);
  assert.ok(!fs.existsSync(path.join(dir, 'docs', 'PROTOTYPE.md')));
});

test('new --from a link keeps the prototype’s own pages, in case its link stops working', async () => {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/brief.json') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...WITH_PROTOTYPE, prototype: `http://127.0.0.1:${server.address().port}/prototype?k=1` }));
    if (u.pathname === '/prototype' && u.searchParams.get('k') === '1') return res.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>${u.searchParams.get('view') ?? 'phone'}</title>`);
    res.writeHead(404).end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  try {
    const cwd = tmp();
    const { stdout } = await run('node', [CLI, 'new', '--from', `http://127.0.0.1:${server.address().port}/brief.json`, '--no-git', '--no-install', '--json'], { cwd });
    const r = JSON.parse(stdout);
    for (const [name, view] of [['phone', 'phone'], ['dashboard', 'laptop'], ['landing', 'web']]) assert.match(read(r.dir, `docs/prototype/${name}.html`), new RegExp(`<title>${view}</title>`));
    assert.match(read(r.dir, 'docs/PROTOTYPE.md'), /docs\/prototype\/ \(phone\.html, dashboard\.html, landing\.html\)/);
  } finally {
    server.close();
  }
});

test('the look the owner approved: the faces the prototype was drawn in and the logo they picked are the app’s', () => {
  const dir = path.join(tmp(), 'tide');
  const look = { faces: 'serif', mark: 'M12 12L88 12 88 88z', accent: '#2f6b4f', canvas: 'light', corners: 'soft', home: 'photo', palette: { bg: '#F2F2F6', tint: 'not a colour' } };
  const brief = path.join(tmp(), 'brief.json');
  fs.writeFileSync(brief, JSON.stringify({ ...BRIEF, look, plan: { summary: 'A prototype.', units: [] } }));
  const r = JSON.parse(execFileSync('node', [CLI, 'new', dir, '--from', brief, '--no-git', '--no-install', '--json'], { encoding: 'utf8' }));
  assert.equal(r.ok, true);
  assert.equal(r.options.faces, 'serif', 'the look says the faces when the options don’t');
  const fonts = read(dir, 'src/lib/fonts.ts');
  assert.match(fonts, /@expo-google-fonts\/fraunces\/600SemiBold/);
  assert.match(fonts, /Fraunces_600SemiBold/);
  assert.match(fonts, /@expo-google-fonts\/dm-sans\/400Regular/, 'serif keeps DM Sans for the text');
  assert.doesNotMatch(fonts, /SpaceGrotesk|space-grotesk/);
  const logo = read(dir, 'src/lib/logo.ts');
  assert.match(logo, /export const MARK_PATH = 'M 12 12 L 88 12 88 88 Z';/);
  assert.match(logo, /export const BOX = \{ x: 0, y: 0, size: 100 \};/);
  assert.doesNotMatch(logo, /RING|placeholder/);
  const proto = read(dir, 'docs/PROTOTYPE.md');
  assert.match(proto, /## The look the owner approved/);
  assert.match(proto, /Fraunces for what's read first, DM Sans for the rest/);
  assert.match(proto, /no logo round/);
  assert.match(proto, /the scheme's shades #F2F2F6 \(bg\)\./, 'a shade that isn’t a colour is left out');
});

test('a look with no mark picked leaves the template’s mark, for the logo round', () => {
  const b = parseBrief({ ...BRIEF, look: { faces: 'nope', mark: '<script>', icon: 'a ring' } });
  assert.equal(b.look.faces, 'grotesk');
  assert.equal(b.look.mark, '');
  assert.equal(b.input.faces, undefined, 'an unknown pairing in the look sets nothing');
});

const MARKET = {
  summary: 'Route apps log paddles; few plan a trip with tide.',
  rivals: [
    { name: 'Paddle Logger', url: 'https://paddlelogger.com', what: 'Logs paddles | and speed', price: 'Free', overlap: 'some', edge: 'Plans ahead' },
    { name: '<b>No link</b>', url: 'javascript:alert(1)', what: 'Something', price: '', overlap: 'close', edge: '' },
    { name: 'Nothing said', what: '' },
  ],
  gaps: ['Tide along the route', 7],
  position: 'Plan the trip, not just log it',
  sources: [{ title: 'Paddle Logger', url: 'https://paddlelogger.com' }, { title: 'Bad', url: 'ftp://x' }],
  at: '2026-12-01T10:00:00Z',
};

test('the builder’s market research is kept, clean, and starts docs/RESEARCH.md’s landscape', () => {
  const b = parseBrief({ ...WITH_PROTOTYPE, market: MARKET });
  assert.equal(b.market.rivals.length, 2, 'a rival with nothing said is dropped');
  assert.equal(b.market.rivals[1].name, 'No link', 'tags are stripped');
  assert.equal(b.market.rivals[1].url, '', 'only web links are kept');
  assert.deepEqual(b.market.gaps, ['Tide along the route']);
  assert.equal(b.market.sources.length, 1);
  assert.equal(parseBrief(BRIEF).market, null, 'a brief from before the research still reads');

  const dir = path.join(tmp(), 'paddle');
  execFileSync('node', [CLI, 'new', dir, '--from', writeBrief({ ...WITH_PROTOTYPE, market: MARKET }), '--no-git', '--no-install', '--json'], { encoding: 'utf8' });
  const research = read(dir, 'docs/RESEARCH.md');
  assert.match(research, /## Competitive landscape\n\nFrom the app builder's research \(2026-12-01\)/);
  assert.match(research, /\| \[Paddle Logger\]\(https:\/\/paddlelogger\.com\) \| some \| Logs paddles \/ and speed \| Free \| Plans ahead \|/);
  assert.match(research, /- \[Paddle Logger\]\(https:\/\/paddlelogger\.com\)/);
});

test('a brief the owner approved says so, and the build doesn’t wait for another yes', () => {
  assert.equal(parseBrief({ ...WITH_PROTOTYPE, approved: 'not a date' }).approved, '');
  const dir = path.join(tmp(), 'yes');
  execFileSync('node', [CLI, 'new', dir, '--from', writeBrief({ ...WITH_PROTOTYPE, approved: '2026-12-02T12:00:00Z' }), '--no-git', '--no-install', '--json'], { encoding: 'utf8' });
  const md = read(dir, 'docs/PROTOTYPE.md');
  assert.match(md, /The owner approved this prototype, with these notes, on 2026-12-02/);
  assert.doesNotMatch(md, /isn't asked to approve the prototype while a box is open/);
});
