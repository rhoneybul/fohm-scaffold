---
name: app-design
description: Design an app made with fohm-scaffold in the house style shared with Naz and Etapa, from the owner's references, with lots of photos, and review it before the owner sees it. Use when designing, shaping or restyling screens, adding design references from Mobbin, choosing the colour scheme or navigation, adding photos, or before sending the owner a preview.
---

# Design an app

The house style is the app's `DESIGN.md`: the Naz and Etapa family, with Space Grotesk 600 and DM Sans (or the pairing the owner approved on the app builder's prototype, `--faces`: the faces are whatever `src/lib/fonts.ts` loads), grouped-row cards, the ink pill with an accent disc, neutral chips, the floating tab bar as the only shadow, and sentence case.
The owner's references from Mobbin are adopted **within** it, never instead of it.
Strong consistency comes from building only with the kit: every screen is the same components on the same tokens.

**The approved prototype comes first.** The owner taps through their app on a Claude Design canvas and approves it before anything is created (the new-app skill, step 3, and its `reference/prototype.md`); its link is in `DESIGN.md` under *Prototype*. From the app builder, `docs/PROTOTYPE.md` has the owner's notes on the first draft: the build keeps every one the approved prototype made.
The screens are built to it: it already answered the three questions below, the contract follows it screen by screen, and every review compares with it.
An app with no prototype gets one before any screen is designed.

Summary of the style: [reference/house-style.md](reference/house-style.md).

## The steps

1. **Pull references.** With the Mobbin tools, find the screens of each app the owner likes (onboarding, home, progress, paywall, and the flows this app needs), and note concretely what to take from each within the house style. Add at least three to `DESIGN.md` → *References*. [reference/references.md](reference/references.md).
2. **Ask the owner three questions**, in one message, with the references open: the type of app, the navigation (tabs or a hub), and the colour scheme (three or four whole palettes suggested from their brand, what the app is about and the apps they like, shown on a decision page for them to pick the one they like most, each measured first with `/charles-color-analysis`: [reference/colour.md](reference/colour.md)). The approved prototype answers them; ask only what it left open.
3. **Write the direction contract** to `.impeccable/surfaces/<screen>.md` (THESIS, OWN-WORLD, STORY naming the prototype's screen and the references, FIRST VIEWPORT), with `/impeccable shape` for a new screen or `critique` for one that exists.
4. **The logo round** runs in the prototype (the new-app skill's `reference/prototype.md`), so here the chosen mark is put into code; an app without a prototype runs it now, after the name and before the brand assets: the owner's artwork traced, or four concepts held to `/charles-unreasonable-craft` (breadth first past the obvious mark, one fresh critic's round) on a grid in the house palette, compared on one sheet at 1024, 180, 58 and 29 px and a 32 px favicon on light and dark (legibility at 29 px first), shown on a decision page, the chosen one refined at least once more into the mark, the app icon, the wordmark and the favicon as SVG, its PNGs rendered by `npm run brand`, shown wherever the app signs itself with the kit's `Lockup` and `Mark`, its geometry in `DESIGN.md`. [reference/logo.md](reference/logo.md).
5. **Plan the photos** for every screen: which slot, which source, which credit. [reference/photos.md](reference/photos.md).
6. **Build only with the kit** (`src/components/ui.tsx`, `board.tsx`, `choice.tsx`, `tab-bar.tsx`) and the tokens (`src/lib/theme.ts`: `C`, `F`, `T`, `S`, `R`). Never a one-off style. A component the kit lacks is added to the kit, then used.
   Before building a player, share cards or anything a sibling has, read theirs (the new-app skill's `reference/borrow.md`: Naz's `player.js`, `app/src/share/`, the kit in `ui.js`, Etapa's `src/theme/index.js`).
7. **Capture** with `npx expo export --platform web && npm run screens` at 393×852, and with Playwright at 412×915; fail on any page error.
   The landing page's Inside the app is those screenshots of the app's own key screens with its real content in them (`APP.screens`, `public/landing/`): one a visitor would recognise as this app, never a template screen or an empty state; with none it shows no screens, and the launch check stays missing.
8. **Get a fresh review** before the owner sees anything: the `impeccable-finish-reviewer` agent, or `/impeccable`'s finish review, against the prototype, the references, the contract, the house style and the checklist, with `/charles-unslop`'s audit of AI tells (the app's `.claude/skills/charles-unslop/`) and `/charles-color-analysis`'s measurements of the screens' colour. [reference/review.md](reference/review.md).
9. **Fix, re-capture, re-check.** Update `DESIGN.md` only for a real change to the system.

## The checklist before every preview

- No eyebrows or uppercase labels.
- No accent on unselected chips.
- No stacked stat tiles for long facts.
- No blurred stills under text.
- No burnt-in third-party lettering.
- No card in a card.
- One primary action a screen.
- No coach unless there's a real one.
- Tokens only.
- Photos in every slot: the member's own, the goal as the hero, a thumbnail on every row, a photo on every hub card, the landing led by a photo, empty states with a photo, credits inside the card.

## When it changes

- Every change that alters how a screen looks or flows gets `/impeccable` and `/charles-unslop` together, as its design review: unslop's signs walked on the rendered screens and the ones found fixed inside the house style, which wins where they disagree; the PR lists them.
- Every change that touches colour (a token, the scheme, a screen's colours, a new screen) gets `/charles-color-analysis`: the screens rendered and measured by route (APP for the app and the dashboard, LANDING for the landing, onboarding and the paywall), fixes as exact OKLCH and hex confirmed with `contrast` or `palette`, the findings and their numbers in the PR. The house's fixed parts (the ink, the structure) stay; the skill sets the measurements.
- A copy tweak or a one-property style fix skips both; the PR says why in a line.
- A new screen or flow gets `shape`; a real rework gets `critique` and `polish`.
- The other vendored design skills (the app's `docs/DESIGN-SKILLS.md` says what each does): `charles-ux-animation` for any motion or interaction, `charles-polish` before step 8's review, `charles-store-screenshots` for the store set; `charles-print-design` only when the owner asks.
- The brand comes from the owner's own artwork in `assets/brand/`: traced, never redrawn by hand; without artwork, from the logo round ([reference/logo.md](reference/logo.md)).
