import { FACES, FACE_IDS } from './faces.mjs';
import { NEUTRALS, SCHEMES, schemeFrom, suggestSchemes, tokensOf } from './schemes.mjs';

/**
 * The choices a new app is made from, their defaults, and their checks. In a
 * terminal, `new` asks for any not given as flags; otherwise it takes them as given.
 */
export const KINDS = ['coaching', 'app', 'game'];

export const QUESTIONS = [
  { key: 'idea', ask: 'In a sentence, what does it do, and for whom?', example: 'A pocket surf coach that tells beginners what to work on next, between lessons.' },
  { key: 'business', ask: 'Whose business is it, and what do they sell already?', example: 'A Cornwall surf school: retreats, private coaching and video analysis.' },
  {
    key: 'name',
    ask: 'What is the app called? (no name yet? ask Claude for ideas: the new-app skill checks them)',
    example: 'Tidepool',
    required: true,
  },
  { key: 'kind', ask: 'Coaching progression, a plain app, or a game? (coaching/app/game)', example: 'coaching', default: 'coaching', choices: KINDS },
  {
    key: 'coach',
    ask: 'Is there a real coach in the app, or is it programs? (yes: a person answers members and notes their progress; no: programs with nobody behind them, and the app speaks as itself)',
    example: 'no',
    default: 'yes',
    choices: ['yes', 'no'],
  },
  {
    key: 'routes',
    ask: 'Do members plan routes on a map? (yes: routes snapped to real roads and paths with Mapbox, off until its token is set; no: no maps)',
    example: 'yes',
    default: 'no',
    choices: ['yes', 'no'],
  },
  { key: 'inspiration', ask: 'Apps you like the look and feel of (comma-separated, e.g. from Mobbin)', example: 'Speak, Ahead, Strava', default: '' },
  { key: 'tagline', ask: 'One line on what it does for people (the landing page headline)', example: 'Practise every day, with your coach beside you.' },
  { key: 'memberWord', ask: 'What do you call the people who use it?', example: 'student', default: 'member' },
  { key: 'ownerWord', ask: 'What do you call the person who runs it? (coach for a coaching app with a coach, team with no coach, else owner)', example: 'coach' },
  { key: 'operator', ask: 'Who runs it (person or company, for the privacy policy)?', example: 'Tidepool Ltd' },
  { key: 'country', ask: 'Which country is the business in? (for registering it, tax and the domain)', example: 'Australia', default: '' },
  {
    key: 'registration',
    ask: 'The business’s registration, as the terms should show it (blank if it isn’t registered yet)',
    example: 'company number 01234567, registered in England and Wales',
    default: '',
  },
  {
    key: 'address',
    ask: 'The business’s registered office address, for the terms and privacy policy (blank if it isn’t registered yet; a UK company must show it)',
    example: '1 High Street, Bristol BS1 1AA',
    default: '',
  },
  { key: 'supportEmail', ask: 'Support email address', example: 'hello@tidepool.app' },
  { key: 'domain', ask: 'Domain it will live at (blank for <slug>.fohm.io)', example: 'tidepool.app', default: '' },
  { key: 'bundleId', ask: 'iOS/Android app id (reverse domain)', example: 'app.tidepool' },
  {
    key: 'scheme',
    ask: 'Colour scheme (a number from the list, or a name)',
    example: 'ocean',
    default: '',
    schemes: true,
  },
  { key: 'accent', ask: 'Your own brand colour, if you have one (hex; blank keeps the scheme’s)', example: '#2F6B4F', default: '' },
  {
    key: 'faces',
    ask: `Typefaces (${FACE_IDS.map((id) => `${id}: ${FACES[id].about}`).join('; ')})`,
    example: 'grotesk',
    default: 'grotesk',
    choices: FACE_IDS,
  },
];

/** Countries the business reference (skills/app-launch) has specific guidance for, by the names people type. */
const COUNTRY_CODES = {
  AU: ['au', 'aus', 'australia'],
  GB: ['gb', 'uk', 'united kingdom', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
  US: ['us', 'usa', 'united states', 'united states of america', 'america'],
};

/** AU, GB or US for a country with specific guidance; anything else stays as typed. */
export function countryCode(answer) {
  const a = String(answer ?? '')
    .trim()
    .replace(/[.]/g, '')
    .toLowerCase();
  if (!a) return '';
  const code = Object.keys(COUNTRY_CODES).find((c) => COUNTRY_CODES[c].includes(a));
  return code ?? String(answer).trim();
}

/** Where an app without a domain of its own lives: <slug>.fohm.io. */
export const DEFAULT_PARENT_DOMAIN = 'fohm.io';

/** A domain as typed (with or without https:// and a path), or '' when it isn't one. */
export const cleanDomain = (d) =>
  String(d ?? '')
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
export const isDomain = (d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d);

/** Answers that mean "not registered yet", given where the registration itself was asked for. */
const NOT_YET = new Set(['no', 'n', 'none', 'nope', 'not yet', 'not registered', 'n/a', 'na', '-']);
const YES = new Set(['yes', 'y', 'yep', 'registered']);

export const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'app';

/** Fills defaults that depend on other answers, then checks everything. Returns { options } or { errors }. */
export function resolveOptions(input = {}) {
  const o = {};
  for (const q of QUESTIONS) {
    const v = input[q.key];
    o[q.key] = typeof v === 'string' ? v.trim() : v === undefined ? undefined : String(v);
  }
  o.name = o.name || '';
  o.slug = slugify(input.slug || o.name);
  o.kind = (o.kind || 'coaching').toLowerCase();
  o.idea = o.idea || '';
  o.business = o.business || '';
  o.inspiration = (o.inspiration || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .join(', ');
  o.tagline =
    o.tagline ||
    (o.kind === 'game' ? `${o.name}: a quick game to play anywhere.` : o.kind === 'coaching' ? `Your coach in your pocket, between sessions.` : `${o.name}: a short line on what it does for people.`);
  o.memberWord = (o.memberWord || 'member').toLowerCase();
  const coach = String(o.coach ?? 'yes').trim().toLowerCase();
  o.coach = !['no', 'n', 'false', 'programs', 'none'].includes(coach);
  const routes = String(o.routes ?? 'no').trim().toLowerCase();
  o.routes = ['yes', 'y', 'true', 'routes', 'maps'].includes(routes);
  o.ownerWord = (o.ownerWord || (!o.coach ? 'team' : o.kind === 'coaching' ? 'coach' : 'owner')).toLowerCase();
  o.operator = o.operator || o.name;
  o.country = countryCode(o.country);
  o.registration = NOT_YET.has((o.registration || '').toLowerCase()) ? '' : o.registration || '';
  o.address = NOT_YET.has((o.address || '').toLowerCase()) ? '' : (o.address || '').replace(/^at\s+/i, '');
  // The terms show the registration as one line: the number, then where its office is.
  if (o.address && !o.registration.toLowerCase().includes(o.address.toLowerCase())) o.registration = [o.registration, `at ${o.address}`].filter(Boolean).join(', ');
  o.domain = cleanDomain(o.domain);
  o.supportEmail = o.supportEmail || (o.domain ? `hello@${o.domain}` : 'support@example.com');
  o.bundleId = o.bundleId || (o.domain ? o.domain.split('.').reverse().join('.').replace(/-/g, '') : `com.example.${o.slug.replace(/-/g, '')}`);
  // No domain of its own: it lives at <slug>.fohm.io, which the wildcard CNAME on fohm.io points at Vercel (Robert, Dec 2026).
  o.domain = o.domain || `${o.slug}.${DEFAULT_PARENT_DOMAIN}`;
  // The colour scheme: the one named, one built around the owner's own colour,
  // or else the one that suits what the app is about and the apps they like.
  if (o.accent && !o.accent.startsWith('#')) o.accent = `#${o.accent}`;
  const accentOk = !o.accent || /^#[0-9a-fA-F]{6}$/.test(o.accent);
  o.scheme = (o.scheme || '').toLowerCase();
  const scheme = schemeFrom({ scheme: o.scheme || (o.accent ? '' : suggestSchemes(o)[0].id), accent: accentOk ? o.accent : '' });
  if (scheme) {
    o.scheme = scheme.id;
    o.colours = tokensOf(scheme);
    o.schemeName = scheme.name;
    o.schemeMood = scheme.mood;
    o.schemeGround = NEUTRALS[scheme.neutrals].label;
    if (accentOk) o.accent = o.colours.accent;
  }

  o.faces = (o.faces || 'grotesk').toLowerCase();

  const errors = [];
  if (!o.name) errors.push('name is required (no name yet? the new-app skill proposes and checks some)');
  if (!KINDS.includes(o.kind)) errors.push(`kind must be one of ${KINDS.join(', ')}`);
  if (!['yes', 'y', 'true', 'coach', 'no', 'n', 'false', 'programs', 'none'].includes(coach)) errors.push('coach is yes (a real coach answers members) or no (programs, with nobody behind them)');
  if (!['yes', 'y', 'true', 'routes', 'maps', 'no', 'n', 'false', 'none'].includes(routes)) errors.push('routes is yes (members plan routes on a map, with Mapbox) or no');
  if (!accentOk) errors.push('accent must be a 6-digit hex colour, like #2F6B4F');
  if (!FACE_IDS.includes(o.faces)) errors.push(`faces must be one of ${FACE_IDS.join(', ')}`);
  if (!scheme) errors.push(`scheme must be one of ${SCHEMES.map((s) => s.id).join(', ')}`);
  if (!/^[a-zA-Z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*)+$/.test(o.bundleId)) errors.push('bundleId must look like com.company.app (letters and digits, dot-separated)');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.supportEmail)) errors.push('supportEmail must be an email address');
  if (o.domain && !isDomain(o.domain)) errors.push('domain must look like example.com');
  if (YES.has(o.registration.toLowerCase())) errors.push('registration is the number itself, as the terms should show it (like ABN 51 824 753 556), or blank if it isn’t registered yet');
  for (const k of ['name', 'tagline', 'operator', 'memberWord', 'ownerWord', 'idea', 'business', 'inspiration', 'country', 'registration', 'address']) {
    if (/["`\\]/.test(o[k] ?? '')) errors.push(`${k} can't contain quotes or backslashes`);
    if (/[\u0000-\u001f\u007f]/.test(o[k] ?? '')) errors.push(`${k} can't contain line breaks`);
  }
  return errors.length ? { errors } : { options: o };
}
