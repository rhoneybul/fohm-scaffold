/**
 * A brief from the app builder (fohm's site, /app-builder): what a visitor answered,
 * as `new`'s options and the markdown brief Claude carries on from. `new --from`
 * reads one from a file or a link and makes the app from it, so nothing is retyped.
 *
 * The contract, version 1 (the builder's `briefJson` writes it):
 *   { fohm: 'app-builder-brief', version: 1, source?, options: { name, idea, ... }, answers?: {...}, brief?: '# markdown',
 *     prototype?: 'link', plan?: { summary, decisions, units: [{ id, title, frame, shows, layout? }] },
 *     screens?: [{ id, title, unit, frame }], notes?: [{ screen?, title, text }],
 *     look?: { faces, display, text, mark?, icon?, accent, canvas, corners, home, palette? },
 *     market?: { summary, rivals: [{ name, url, what, price, overlap, edge }], gaps, position, flag?, sources: [{ title, url }], at },
 *     approved?: 'ISO date' }
 * `market` is the research the builder did while they answered, kept as the start of docs/RESEARCH.md.
 * `approved` is when the owner said the prototype, with their notes, is their app to build: the build doesn't wait for another yes.
 * `options` holds only keys `new` takes (lib/options.mjs QUESTIONS); anything else is ignored.
 * The prototype the owner tapped through and their notes on it are what the app is built from: `new --from`
 * keeps them in the app as docs/PROTOTYPE.md, with the prototype's own pages in docs/prototype/.
 * The look is what the owner approved on it: `options.faces` is the pairing it was drawn in, and
 * `look.mark` the logo they picked in its logo round, which `new` makes the app's mark (src/lib/logo.ts).
 */
import fs from 'node:fs';

import { FACES } from './faces.mjs';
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
  const look = lookOf(data.look);
  // Every app ships the house pairing, Space Grotesk and DM Sans, as Naz and Etapa (Robert, Dec 2026:
  // a brief's "clean" faces made solvaa look unlike his other apps). A brief never picks the faces;
  // only `new --faces` does.
  delete input.faces;
  return {
    input,
    brief: typeof data.brief === 'string' ? data.brief : '',
    answers: data.answers ?? {},
    source: data.source || source,
    prototype: typeof data.prototype === 'string' && /^https?:\/\//.test(data.prototype) ? data.prototype : '',
    plan: planOf(data.plan),
    screens: list(data.screens).map((x) => ({ id: text(x.id), title: text(x.title), unit: text(x.unit), frame: text(x.frame) })).filter((x) => x.id),
    notes: list(data.notes).map((x) => ({ screen: text(x.screen), title: text(x.title), text: text(x.text) })).filter((x) => x.text),
    look,
    market: marketOf(data.market),
    approved: typeof data.approved === 'string' && !Number.isNaN(Date.parse(data.approved)) ? new Date(data.approved).toISOString() : '',
  };
}

/** The builder's market research, every field checked and cut to size; null when there's none worth keeping. */
function marketOf(m) {
  if (!m || typeof m !== 'object') return null;
  const link = (v) => (/^https?:\/\/\S+$/.test(text(v)) ? text(v) : '');
  const rivals = list(m.rivals)
    .map((r) => ({ name: text(r?.name).slice(0, 60), url: link(r?.url), what: text(r?.what).slice(0, 200), price: text(r?.price).slice(0, 60), overlap: text(r?.overlap).slice(0, 10), edge: text(r?.edge).slice(0, 200) }))
    .filter((r) => r.name && r.what);
  if (!rivals.length) return null;
  return {
    summary: text(m.summary).slice(0, 400),
    rivals: rivals.slice(0, 6),
    gaps: (Array.isArray(m.gaps) ? m.gaps : []).map((g) => text(g).slice(0, 240)).filter(Boolean).slice(0, 4),
    position: text(m.position).slice(0, 240),
    flag: text(m.flag).slice(0, 400),
    sources: list(m.sources).map((x) => ({ title: text(x?.title).slice(0, 120), url: link(x?.url) })).filter((x) => x.url).slice(0, 12),
    at: text(m.at).slice(0, 10),
  };
}

const cell = (v) => String(v ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ');

/** The builder's market research as the start of docs/RESEARCH.md's landscape: to check against its sources and finish. */
export function marketMarkdown(m) {
  if (!m) return '';
  return `From the app builder's research${m.at ? ` (${m.at})` : ''}: check each against its source before relying on it.

${m.summary}

| App | Overlap | What it does | Price | Where this app could differ |
| -- | -- | -- | -- | -- |
${m.rivals.map((r) => `| ${r.url ? `[${cell(r.name)}](${r.url})` : cell(r.name)} | ${cell(r.overlap) || 'some'} | ${cell(r.what)} | ${cell(r.price) || 'not given'} | ${cell(r.edge)} |`).join('\n')}
${m.flag ? `\nThe closest: ${m.flag}\n` : ''}${m.gaps.length ? `\nWhat they leave undone:\n\n${m.gaps.map((g) => `- ${g}`).join('\n')}\n` : ''}${m.position ? `\nWhere this app could stand: ${m.position}\n` : ''}${m.sources.length ? `\nSources:\n\n${m.sources.map((x) => `- [${cell(x.title) || x.url}](${x.url})`).join('\n')}\n` : ''}`;
}

/**
 * A logo's path as the builder sends it, kept only if it is path data and nothing else (it goes into
 * src/lib/logo.ts as a string), spaced after each command and closed, as logo.ts's test reads it. Else ''.
 */
export function cleanMark(v) {
  const d = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (!/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9 .,eE-]{3,5999}$/.test(d)) return '';
  const spaced = d.replace(/([MmLlHhVvCcSsQqTtAaZz])/g, ' $1 ').replace(/\s+/g, ' ').trim().replace(/z$/, 'Z');
  return spaced.endsWith('Z') ? spaced : `${spaced} Z`;
}

const hex = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : '');

function lookOf(l) {
  if (!l || typeof l !== 'object') return null;
  const faces = 'grotesk'; // the house pairing, whatever the builder's prototype was drawn in
  const palette = l.palette && typeof l.palette === 'object' ? Object.fromEntries(['bg', 'surface', 'deep', 'tint'].map((k) => [k, hex(l.palette[k])]).filter(([, v]) => v)) : {};
  return {
    faces,
    mark: cleanMark(l.mark),
    icon: text(l.icon),
    accent: hex(l.accent),
    canvas: l.canvas === 'dark' ? 'dark' : 'light',
    corners: ['round', 'soft', 'square'].includes(l.corners) ? l.corners : 'soft',
    home: l.home === 'list' ? 'list' : 'photo',
    palette,
  };
}

/** The look the owner approved, for docs/PROTOTYPE.md: the real prototype and the app keep it. */
function lookMarkdown(look) {
  const [display] = FACES[look.faces].display;
  const [body] = FACES[look.faces].text;
  const shades = Object.entries(look.palette).map(([k, v]) => `${v} (${k})`).join(', ');
  return `
## The look the owner approved

The builder's prototype was drawn in this and the owner approved it: the real prototype is drawn in it and the app ships it, so what they saw is what they get. Change none of it unless the owner asks.

- **Faces:** ${display} for what's read first, ${body} for the rest (\`faces\`: \`${look.faces}\`, already in src/lib/fonts.ts). Draw the Claude Design canvas in them, from Google Fonts.
- **Logo:** ${look.mark ? 'the mark the owner picked in the builder\'s logo round, already in src/lib/logo.ts (run `npm run brand` for the icons). It is the logo: no logo round. Draw it wherever the app signs itself.\n\n  ```svg\n  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="' + look.mark + '"/></svg>\n  ```' : `none picked: the prototype showed ${look.icon || 'a stand-in'}, so the logo round decides it, and its mark is used everywhere from then on.`}
- **Colours:** ${look.accent ? `the accent ${look.accent}, ` : ''}on a ${look.canvas} canvas${shades ? `; the scheme's shades ${shades}` : ''}.
- **Shape:** ${look.corners} corners; Home leads with ${look.home === 'photo' ? 'a photo of the goal' : "the list of what's next"}.
`;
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
export function prototypeMarkdown({ plan, screens = [], notes = [], prototype, files = {}, look = null, approved = '' }, o) {
  if (!plan && !notes.length && !look) return '';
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

${approved ? `The owner approved this prototype, with these notes, on ${approved.slice(0, 10)}, and asked for it to be built: make the notes and build it without asking for another yes.\n\n` : ''}${notes.length ? `Each is a change the owner asked for. Make it on the real prototype and tick it here, or write under it in a line why not.${approved ? '' : " The owner isn't asked to approve the prototype while a box is open."}\n\n${notes.map((n) => `- [ ] **${n.title}**${n.screen ? ` (screen \`${n.screen}\`)` : ''}: ${n.text}`).join('\n')}` : 'The owner wrote none.'}
${
  plan
    ? `
## The screens

${plan.summary}
${plan.decisions.length ? `\nThe calls it made: ${plan.decisions.join(' ')}\n` : ''}
${parts.join('\n')}
`
    : ''
}${look ? lookMarkdown(look) : ''}`;
}

/** The brief as the app keeps it, docs/BRIEF.md: a line on where it came from, then the builder's markdown. */
export function briefMarkdown({ brief }, o) {
  // Not the link it came from: that link is the only key to the submission, and this file is committed.
  const head = `# ${o.name}: the brief\n\nFrom the app builder, and made with \`fohm-scaffold new --from\`.\nThe new-app skill takes these answers as said and asks only what's still open below.\n`;
  return `${head}\n${brief.trim()}\n`;
}
