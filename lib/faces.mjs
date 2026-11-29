/**
 * The type: a display face for what's read first (titles, headings, numbers, buttons) and a
 * text face for the rest. The template ships the house pairing, Space Grotesk and DM Sans;
 * `faces` picks one of the four the app builder's prototype is drawn in (fohm's site,
 * app-builder/prototype-doc.ts, TYPE_FACES), so the app ships the type the owner approved.
 * Every face is an @expo-google-fonts package already in the template's package.json; `new`
 * swaps the names through the files that name them, and the weights stay the template's.
 */
export const FACES = {
  grotesk: { about: 'Space Grotesk and DM Sans: technical and sporty, the house pairing', display: ['Space Grotesk', 'SpaceGrotesk', 'space-grotesk'], text: ['DM Sans', 'DMSans', 'dm-sans'] },
  serif: { about: 'Fraunces and DM Sans: editorial and calm, a serif for titles', display: ['Fraunces', 'Fraunces', 'fraunces'], text: ['DM Sans', 'DMSans', 'dm-sans'] },
  clean: { about: 'Inter Tight and Inter: neutral, dense and data-led', display: ['Inter Tight', 'InterTight', 'inter-tight'], text: ['Inter', 'Inter', 'inter'] },
  rounded: { about: 'Nunito and Nunito Sans: soft, friendly and playful', display: ['Nunito', 'Nunito', 'nunito'], text: ['Nunito Sans', 'NunitoSans', 'nunito-sans'] },
};

export const FACE_IDS = Object.keys(FACES);

/** The template's files that name the faces: the code that loads them, and the docs that describe them. */
export const FACE_FILES = ['src', 'scripts', 'DESIGN.md', 'AGENTS.md', 'assets/brand/README.md'];

/**
 * The text with the house pairing's names (as written, as React Native's family ids, and as package
 * names) swapped for `id`'s. The text face goes first, so a pairing that keeps DM Sans keeps it whole.
 */
export function withFaces(s, id) {
  const to = FACES[id];
  if (!to || id === 'grotesk') return s;
  const from = FACES.grotesk;
  // One pass, so a name swapped in is never swapped again (Nunito Sans holds Nunito).
  const pairs = [...from.text.map((f, i) => [f, to.text[i]]), ...from.display.map((f, i) => [f, to.display[i]])];
  const re = new RegExp(pairs.map(([f]) => f.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('|'), 'g');
  const map = new Map(pairs);
  return s.replace(re, (m) => map.get(m));
}
