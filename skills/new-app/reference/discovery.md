# Discovery: the chat that leads to the prototype

**Why.** One long list of ten questions in a message got thin answers, asked what the idea had already said, and never asked what a member does in the app.
So discovery is a live chat: one or two questions a turn, each chosen from what the person has said so far, until the brief below holds everything the prototype, `new` and the launch need.
Then it hands straight on to the research and the prototype, with nothing left to ask.

## Starting from the app builder

The app builder (fohm's site, `/app-builder`) is the usual way in: the owner answers its questions, taps through a prototype of their app, and the submission hands Claude a prompt, "Read <brief link> and build this app with fohm-scaffold, following its new-app skill".
The scaffold is driven from Claude, never run by hand first: the brief carries what Claude needs to run it.

- **The answers** are rows *said* (the idea, the business, the kind and the coach, the app's own features with how each works, looks and what it reads, the name and whether it's final, what people are here for and work towards, their content, the apps they like, the colour, the logo, the photo, the audience and the ambition).
- **The prototype** they tapped through is described under *The prototype*, the builder's plan part by part with every screen and the owner's note under it, and a link to it: the first draft of the Claude Design prototype ([prototype.md](prototype.md)).
- **My notes on the prototype**, when it's there, is what the owner wrote on its screens as they tapped through, a checklist with each note's screen: changes they asked for, as said as any answer. Make each one on the Claude Design prototype, or say in a line why not, and keep them on the checklist until they're done; the owner isn't asked to approve it while one is open ([prototype.md](prototype.md)).
- **The look I approved** is what the builder's prototype was drawn in: the logo the owner picked in its logo round, the colours and corners. They're settled: the Claude Design prototype is drawn in them and the app ships them (`new --from` writes the mark into `src/lib/logo.ts`), with no logo round when a mark was picked. Its faces aren't: every app ships Space Grotesk and DM Sans, as Naz and Etapa (Robert, Dec 2026), and `--faces` picks another only when the owner asks.
- **The subject**, when it's there, is what the builder found on the web about the activity the app is about, with its sources: start from it ([Know the subject](#know-the-subject)), checking each fact against its source before it goes into the app.
- **The market**, when it's there, is the research the builder did from the web while they answered: rivals with their prices, the closest, the gaps, and its sources. Step 2 starts from it (checked against each source, then finished: sizing from their audience, the categories next door), and `new --from` puts it at the head of `docs/RESEARCH.md`'s landscape.
- **Still to ask me** is only what the owner alone can say and hasn't (the legal name and country, the registration, the support email, Pro's price, their content): ask it in one message and carry on while they answer, a placeholder in each place and each on the checklist as not final. The facts they gave when they handed it over (the builder's Build dialog) are already in the answers.
- **Decide and show me** is what Claude settles from the answers and the subject and market research (the words for people, the domain and app id, onboarding's question, the levels and placement, each feature's failure cases, the navigation, the weekly time): decide each, mark it *decided*, and show them with the prototype to confirm, holding nothing up.
- **Approved**, when it's there, is the owner's yes: they said the builder's prototype, with their notes, is their app to build. Make every note on the Claude Design prototype, send its link with what was decided, then create and build without asking for approval again; their later changes go in as features.
- **Create it** has the command, `new --from <brief.json>`: Claude runs it itself once the name is settled and the prototype approved, with a flag beside it for each answer the chat changed or settled.

An app already made from a brief keeps it as `docs/BRIEF.md`, and the prototype with the owner's notes as `docs/PROTOTYPE.md` (its pages in `docs/prototype/`): read them the same way.

## Know the subject

**Why.** An owner can name their sport but rarely lists its sessions, grades and tests unprompted, and picks in Claude's general words ("Track progress", "Build strength") got answers the app couldn't be built from.
So as soon as the idea says what the app is about, research the subject the way an expert coach knows it, and offer it back.

1. **Research it**, with web search, from the idea alone, before part 2: coaching sites, governing bodies, respected guides and the forums people in it use.
   Find how people say where they are (the real scale), the kinds of it they choose between, the sessions and exercises they do and what each builds, the milestones they build towards across the levels, the tests they measure by and how each is taken, what holds them back and the injuries to respect, the apps and devices they log with, and the words they use.
   Cite a source for each; never guess. The app builder's brief may carry it already as *The subject*.
2. **Offer it back** as picks, in its words, on every question it touches: what they're here for from its kinds and sessions, what they work towards from its milestones, the first number from its tests, what they connect from what they log with.
   For a climbing app that is bouldering, sport and trad; limit bouldering, hangboard repeaters, ARC and antagonist work; a first V5, a 7a redpoint or a big wall; a max hang on a 20 mm edge or a grade pyramid; Crimpd, Lattice and a Tindeq Progressor; finger pulleys to respect.
3. **Ask the choices it reveals** that shape the app, inside the row they belong to: which kinds it covers, the level members start from, the benchmark they take first.
4. **Their words win.** Never contradict what they said, leave out what they said it doesn't do, and mark what the research suggested and they confirmed *decided*.

Keep it in the working folder as `subject.md` with its sources: the programs ([programs.md](programs.md)), onboarding, the catalogues and the safety line are written from it, and at create it goes into `docs/RESEARCH.md`.

## How the chat runs

- **Open with a heads-up**: before the first question, say what's coming: about twelve questions in three parts, ten minutes or so, that anything the answers cover is skipped, that "I don't know" is fine, and that a prototype to tap through comes at the end.
  1. **The idea**: the idea, what it doesn't do, the business and who it's for (3 or 4 questions).
  2. **How it works**: the workflow and its gaps, the app's own features, the coach, what's paid (3 to 7).
  3. **How it looks, and the practical bits**: the apps they like, their brand, the name, who runs it (4 or 5).
- **Say where they are**: open each part with its name and how many questions it has, and keep a line on every turn ("Part 2 of 3, about 6 to go"), recounted as answers skip or add questions.
- **One or two questions a turn**, never a list. Open questions as plain text; a closed one (the kind, yes or no, a pick from drafts) with tappable choices where the surface has them (`AskUserQuestion` in Claude Code), each with a recommended option first.
- **Each turn**: say in a line what you took from their answer, fill the brief, then ask the next question.
- **Offer the subject's own answers** on every question it touches, never general ones ([Know the subject](#know-the-subject)).
- **The next question** is the most important empty row of the brief that their answers make relevant, in the brief's order. Skip a row that doesn't apply (the table's *Only when*), and never ask what an answer or their website already said.
- **Decide what you can, and say it to confirm**: "It sounds like programs with nobody behind them, so the app speaks as itself: right?" A yes or silence keeps it; mark it *decided*.
- **Read before you ask.** The moment they give a website, an Instagram or a document, read it and fill what it says (what they sell, the prices, the levels, the words they use, the photos, the content they have), then confirm it in a line rather than asking.
- **Show, don't describe**: the apps they like as their screens, the workflows as drafts, the names as a decision page.
- **"I don't know" is always a good answer**: offer your recommendation, or mark the row *later* with when it's needed, and move on.
- **Every five or six turns, and whenever they ask**, show the brief so far in a few lines, with what's left.
- **Keep it short**: ten to fifteen turns for an owner with a website and a clear idea. Don't pad it; don't end it with a required row empty.

## The brief

Every row ends *said* (their words), *decided* (yours, confirmed) or *later* (with the step that needs it).
The rows above the line are needed before the prototype; the rest before `new` or the launch, and can wait for the chat's last turns.

| # | Row | Only when | Goes to |
| -- | -- | -- | -- |
| 1 | The idea: what it does, for whom | Always | `--idea`, `PRODUCT.md` thesis |
| 2 | What it doesn't do: what people will expect or ask for that it leaves out, for now or for good | Always, straight after the idea; kept as said, never decided for them | `PRODUCT.md` out of scope; the prototype draws nothing for it |
| 3 | The business, what it sells now, and its website or socials | Always | `--business`, the research, *Evidence on hand* |
| 4 | The members: who they are and where they start from | Always | `PRODUCT.md` *Users*, the level assessment (`ASSESSMENT`) |
| 5 | **The workflow**: what a member does, from opening it the first time to getting what they came for | Always | The prototype's spine, `PRODUCT.md`'s one job |
| 6 | The result, and how a member knows it's working (a number, a feeling, a goal reached) | Always | `PRODUCT.md` *Purpose*, onboarding's why and first number |
| 7 | The kind: a coaching progression, a plain app or a game | Not plain from the workflow | `--kind` |
| 8 | A real coach, or programs with nobody behind them; with a coach, who, and what they answer (videos, questions) | Coaching | `--coach`, the coach screens |
| 9 | The levels, and the questions that place a member | Coaching | `LEVELS`, `ASSESSMENT` |
| 10 | The program: how long, how many sessions a week, how long each, the kit | It's a program | Onboarding's commitment, `docs/PROGRAMS.md` |
| 11 | The goals people train for (places, events, trips) | The workflow ends at one | The catalogue, `research/<name>.json` |
| 12 | A first number a member can take there and then, safely | There's a benchmark | Onboarding's `measure` step |
| 13 | What could hurt someone, and the safety line | It's physical or risky | Safety copy, the terms |
| 14 | What's free, what's paid, and the price | Always | Pro, the paywall, Stripe |
| 15 | **Its own features**: what it must do that the template doesn't (a route planner, a trip planner, a booking calendar), each walked through as below, and whether it can be built | Always; "none" is fine | Their own screens in the prototype, `--routes` for a route on a map, step 9's features |
| 16 | The content they already have (videos, programs, PDFs, photos) | Always | The library, *Evidence on hand* |
| 17 | **The apps they like**, what they like about each, and any they don't | Always | `--inspiration`, `DESIGN.md` *References* |
| 18 | Their brand: a logo or artwork, the colour they think of as theirs | Always | `assets/brand/`, `--accent`, the logo round in the prototype |
| 18a | The colour scheme they like most, from three or four suggested from their brand, what the app is about and the apps they like (`fohm-scaffold schemes`; the app-design skill's `reference/colour.md`) | Always, after the apps they like; shown on a decision page, not asked cold | `--scheme`, `DESIGN.md` *Colour* |
| 19 | What members are called, and the person who runs it | Always | `--member-word`, `--owner-word` |
| 20 | The name, and the landing's headline | Always | `--name` (the naming round if they aren't sure), `--tagline` |
| 21 | What it must never do (a safety or trust line) | Always; decide and confirm | `PRODUCT.md` *Capabilities and Constraints* |
| 22 | Where and when it's used | Decide from the workflow | `PRODUCT.md` *Operating context* |
| | *Before `new` and the launch* | | |
| 23 | The operator (person or company) and the country | Always; the checklist starts on it | `--operator`, `--country` |
| 24 | The registration number and registered office | It's registered | `--registration`, `--address` |
| 25 | The support email | Always | `--support-email` |
| 26 | The domain | They have one; else it follows the name | `--domain` |
| 27 | The app id | Decide from the domain or the name | `--bundle-id` |
| 28 | How many people they reach now (students, followers, a list) | Always; *later* is fine | The research's sizing |

## Asking for the workflow

Ask it early, in their world: "Describe what someone does in the app, from opening it the first time to getting what they came for."
Give an example from their field, such as "someone signs up wanting to improve their rowing fitness over 12 weeks; they answer a few questions about where they're at, get a program, do three sessions a week and see their 2k time drop".
Say that "I don't know, help me figure it out" is a fine answer.
Never call it a hero journey or a user flow: ask them to describe it.

**When they want help**, draft it:

1. From the idea, their website and what it sells, and the flows of the apps they named (Mobbin's `search_flows`), write two or three workflows, each in four to six plain steps, from signing up to the result.
2. Make them different in kind (a program to follow, a coach to send videos to, a catalogue to browse and save from), and recommend one in a line.
3. Leave out of every draft what they said it doesn't do.
4. Ask them to pick one, mix them or change a step. Their pick is the workflow.

**Then make it whole.** Write it back as numbered steps and ask about the gaps it leaves, two or three at most, one a turn: the first day before they've done anything, what they do each time they come back and how often, what happens when they miss a week or finish, where the coach comes in, where they meet the price.
Their answers fill the brief's rows 6 to 14 as they go.

## Asking for its own features

Ask straight after the workflow: "Is there something your app must do that's specific to it?", with the ones real to their activity as picks (for sea kayaking: a route planner, a trip planner, a tide and wind check, a kit list).
A feature the idea or the workflow already named is confirmed, not asked again.

**Then walk each one through until it could be drawn**, one question a turn, worded about that feature in their activity:

1. **How it works**: where someone starts, what they choose, and what they end up with ("Walk me through planning a kayak trip: where do they start, and what do they end up with?").
2. **What it looks like**: the screen it's drawn on (a map with each day's leg, a list of days, a calendar), with the apps they like that do it.
3. **What it needs to know**: what it reads from the world (tide times, the wind forecast, launch spots, campsites).
4. **The gaps**, two at most: when it goes wrong (no signal, the weather turns, a source is down), what's saved and shared, what the dashboard sees of it, and whether it's free or Pro.

Write each back as numbered steps with its screen, like the workflow, and confirm it.

**Then say whether it can be built**, in a line each, before the prototype:

- **Comes with the template**: a route planned on a map is `--routes` (Mapbox, its line following roads or paths; on water, the straight dashed legs are the line, with the distance and time).
- **Ported from Naz or Etapa**: [borrow.md](borrow.md) first (a multi-day trip, tides and forecasts, conditions at a place).
- **Built new**: every source it reads checked for an API, its terms and its price ([research.md](research.md)); a source that can't be had is said, with what the feature does without it (a tide time typed in, say), never drawn as if it could.

A feature too big for a first version is said so, with the smallest version of it that still gets them what they came for, and the rest marked *later*.

## Showing the apps they like

As soon as they name an app, find its screens on Mobbin (`search_screens`, and `search_flows` for the flow their workflow needs) and show the three or four that matter here: its onboarding, home, a session or the core flow, progress, the paywall.
Show each as its image where the surface renders images, always with its Mobbin link, a line each: `**App, Screen** ([Mobbin](https://mobbin.com/...))`.
More than two apps, or a surface that shows no images: one references page (an Artifact) with the screenshots in a grid, and its link.
An app Mobbin doesn't have: say so, show the nearest it has, or ask for a screenshot or a link.

Then ask **what they like about each**, with the screens beside it: "What do you like about these, and is there anything you'd leave out?"
Write their answers in their own words: they are what the design takes from each reference (the app-design skill's `reference/references.md`).

## The end of the chat

When every row is *said*, *decided* or *later*:

1. Write the brief to `brief.md` in the working folder: each row with its answer and how it was settled, **the workflow** as the numbered steps they confirmed, and **the references** with their screens, Mobbin links and what they like about each.
2. Show it to them as a short summary, the workflow in full, with each decision you took marked so they can change it, and one question: "Is this your app? I'll research it and make the prototype next."
3. A correction goes into the brief and the summary again; a yes ends the chat.
4. Then, with no more questions: the naming round if the name isn't settled ([naming.md](naming.md)), the checklist page (the app-launch skill), the research ([research.md](research.md)), and the prototype ([prototype.md](prototype.md)), which walks the workflow step by step.
   Tell them in a line that it's under way and they'll get the link to tap through.

What the research raises goes to them with the prototype, not as more questions now.
At create, the brief fills `new`'s flags, `PRODUCT.md`, `DESIGN.md`'s references and onboarding's steps (`ONBOARDING` in `src/lib/progression.ts`).
