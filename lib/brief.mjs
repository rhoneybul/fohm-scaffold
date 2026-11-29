/**
 * A brief from the app builder (fohm's site, /app-builder): what a visitor answered,
 * as `new`'s options and the markdown brief Claude carries on from. `new --from`
 * reads one from a file or a link and makes the app from it, so nothing is retyped.
 *
 * The contract, version 1 (the builder's `briefJson` writes it):
 *   { fohm: 'app-builder-brief', version: 1, source?, options: { name, idea, ... }, answers?: {...}, brief?: '# markdown',
 *     prototype?: 'link', plan?: { summary, decisions, units: [{ id, title, frame, shows, layout? }] },
 *     screens?: [{ id, title, unit, frame }], notes?: [{ screen?, title, text }] }
 * `options` holds only keys `new` takes (lib/options.mjs QUESTIONS); anything else is ignored.
 * The prototype the owner tapped through and their notes on it are what the app is built from: `new --from`
 * keeps them in the app as docs/PROTOTYPE.md, with the prototype's own pages in docs/prototype/.
 */
import fs from 'node:fs';

import { QUESTIONS } from './options.mjs';

export const BRIEF_KIND = 'app-builder-brief';
/** The heading the builder's brief gives the owner's notes (its prototype-brief.ts); the new-app skill looks for it by name. */
export const NOTES_HEADING = 'My notes on the prototype';
export const BRIEF_VERSION = 1;
const KEYS = new Set(QUESTIONS.map((q) => q.key));

/** Checks a parsed brief and returns `{ input, brief, answers, source }`; throws with what's wrong. */
export function parseBrief(data, source = '') {
  if (!data || typeof data !== 'object' || data.fohm !== BRIEF_KIND) throw new Error(`${source || 'That'} isn't an app builder brief (no "fohm": "${BRIEF_KIND}").`);
  if (data.version !== BRIEF_VERSION) throw new Error(`The brief is version ${data.version}; this fohm-scaffold reads version ${BRIEF_VERSION}. Run the latest: npx github:rhoneybul/fohm-scaffold.`);
  const input = {};
  for (const [k, v] of Object.entries(data.options ?? {})) if (KEYS.has(k) && v !== null && v !== undefined && v !== '') input[k] = String(v);
  return {
    input,
    brief: typeof data.brief === 'string' ? data.brief : '',
    answers: data.answers ?? {},
    source: data.source || source,
    prototype: typeof data.prototype === 'string' && /^https?:\/\//.test(data.prototype) ? data.prototype : '',
    plan: planOf(data.plan),
    screens: list(data.screens).map((x) => ({ id: text(x.id), title: text(x.title), unit: text(x.unit), frame: text(x.frame) })).filter((x) => x.id),
    notes: list(data.notes).map((x) => ({ screen: text(x.screen), title: text(x.title), text: text(x.text) })).filter((x) => x.text),
  };
}

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
/** A string as the brief keeps it: HTML tags taken out, a "<" or ">" in a sentence kept, on one line. */
const text = (v) => (typeof v === 'string' ? v.replace(/<\/?[a-z][a-z0-9-]*(\s[^<>]*)?\/?>/gi, '').replace(/\s+/g, ' ').trim() : '');

function planOf(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    summary: text(p.summary),
    decisions: (Array.isArray(p.decisions) ? p.decisions : []).map(text).filter(Boolean),
    units: list(p.units).map((u) => ({ id: text(u.id), title: text(u.title), frame: text(u.frame), shows: text(u.shows), layout: text(u.layout) })).filter((u) => u.id),
  };
}

/** The prototype's three views, as the builder serves them. */
export const PROTOTYPE_VIEWS = [
  ['phone', ''],
  ['dashboard', 'laptop'],
  ['landing', 'web'],
];

/** Fetches the prototype's own pages from its link, so the app keeps them even if the link stops working; none when it can't. */
export async function prototypeFiles(link) {
  if (!link) return {};
  const files = {};
  for (const [name, view] of PROTOTYPE_VIEWS) {
    try {
      const u = new URL(link);
      if (view) u.searchParams.set('view', view);
      const res = await fetch(u, { headers: { accept: 'text/html' } });
      if (res.ok) files[`${name}.html`] = await res.text();
    } catch {
      // Not kept: docs/PROTOTYPE.md still has the link and every screen.
    }
  }
  return files;
}

/** Reads a brief from an https link or a file. */
export async function readBrief(from) {
  if (/^https?:\/\//.test(from)) {
    const res = await fetch(from, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`Couldn't fetch the brief (${res.status}) from ${from}.`);
    const b = parseBrief(await res.json(), from);
    return { ...b, files: await prototypeFiles(b.prototype) };
  }
  if (!fs.existsSync(from)) throw new Error(`No brief at ${from}.`);
  const b = parseBrief(JSON.parse(fs.readFileSync(from, 'utf8')), from);
  return { ...b, files: await prototypeFiles(b.prototype) };
}

const FRAME = { phone: 'the app, on a phone', laptop: 'the dashboard', web: 'the landing page' };

/**
 * docs/PROTOTYPE.md: the prototype the owner tapped through, part by part with every screen, and their
 * notes, each a box to tick once it's on the real prototype. '' when the brief has neither.
 */
export function prototypeMarkdown({ plan, screens = [], notes = [], prototype, files = {} }, o) {
  if (!plan && !notes.length) return '';
  const noted = new Map(notes.filter((n) => n.screen).map((n) => [n.screen, n]));
  const parts = (plan?.units ?? []).map((u) => {
    const lines = screens
      .filter((s) => s.unit === u.id)
      .map((s) => `  - ${s.title} (\`${s.id}\`)${noted.has(s.id) ? `. **Note:** ${noted.get(s.id).text}` : ''}`);
    return `- **${u.title}**, ${FRAME[u.frame] ?? u.frame}: ${u.shows}${u.layout ? ` Layout: ${u.layout}` : ''}${lines.length ? `\n${lines.join('\n')}` : ''}`;
  });
  const kept = Object.keys(files);
  return `# ${o.name}: the prototype

The app builder drew this from the owner's answers, and the owner tapped through it and wrote the notes below.
It's the first draft of the real prototype (the new-app skill's step 3): start from it, screen for screen, keep what the owner didn't ask to change, and build out what it doesn't have.
${kept.length ? `Its pages are kept in docs/prototype/ (${kept.join(', ')}): open them in a browser to tap through what the owner saw.\n` : ''}${prototype ? 'The builder\'s link to it is in docs/BRIEF.md.\n' : ''}
## ${NOTES_HEADING}

${notes.length ? `Each is a change the owner asked for. Make it on the real prototype and tick it here, or write under it in a line why not. The owner isn't asked to approve the prototype while a box is open.\n\n${notes.map((n) => `- [ ] **${n.title}**${n.screen ? ` (screen \`${n.screen}\`)` : ''}: ${n.text}`).join('\n')}` : 'The owner wrote none.'}
${
  plan
    ? `
## The screens

${plan.summary}
${plan.decisions.length ? `\nThe calls it made: ${plan.decisions.join(' ')}\n` : ''}
${parts.join('\n')}
`
    : ''
}`;
}

/** The brief as the app keeps it, docs/BRIEF.md: a line on where it came from, then the builder's markdown. */
export function briefMarkdown({ brief }, o) {
  // Not the link it came from: that link is the only key to the submission, and this file is committed.
  const head = `# ${o.name}: the brief\n\nFrom the app builder, and made with \`fohm-scaffold new --from\`.\nThe new-app skill takes these answers as said and asks only what's still open below.\n`;
  return `${head}\n${brief.trim()}\n`;
}
