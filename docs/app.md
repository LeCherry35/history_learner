# Learner app (`app/`)

A local web app for working through the study program. It has three parts:
- an explorer tree of the program;
- an In Progress / Complete board;
- notes on topics and points.

## Run
- Dev: `cd app && npm install && npm run dev`, then open http://localhost:5173.
  - The API runs on :3001; Vite proxies `/api` to it.
- Production-style: `npm run build && npm start`, then open http://localhost:3001.
- The `DB_FILE` env var overrides the database path, e.g. for tests.

## Architecture
- **Client:** React + TypeScript (Vite), in `app/src`. UI: Mantine controls with the theme in `src/theme.ts`, custom widgets in `src/styles.css`, Tabler icons, Inter font (`conventions.md` → UI).
- **Server:** Express, run with tsx, in `app/server`.
- **Storage:** SQLite, see `database.md`. The file paths and shapes below describe the former files; the API shapes are unchanged.
- **Program loading:** read from the database on every request. Edits show up after a page reload.
- **Mutations:** every mutation returns the full progress state, and the client replaces its state with it.

## API (`app/server/index.ts`)
- `GET /api/program` — the program tree.
- `GET /api/films?lang=` — all films, best IMDb rating first; the program gives each node its film ids (`films.md`).
- `GET /api/progress` — the full progress state.
- `PUT /api/progress/:id` `{ status | null, order? }` — sets a status through the status rules.
- `POST /api/progress/:id/notes` `{ text }`, `PATCH|DELETE /api/progress/:id/notes/:noteId` — manage notes.
- `GET /api/tests` — topic ids that have a test.
- `GET /api/tests/:id` — the topic's test (404 if none).
- `GET /api/scores` — `{ [topicId]: points }`.
- `GET /api/points/stats` — `{ [pointId]: { total, solved, score } }`: items tied to the point (questions and cards through their slot), those answered right, and the point's score (Points below).
- `GET /api/answers/solved` — ids of questions and match cards answered right.
- `POST /api/answers` `{ answers: [{ id, correct }] }` — logs judged answers (question or match card ids) and returns the scores; an unknown id is 400 and nothing is saved.
- `GET /api/reports` — ids of reported questions and facts; `PUT /api/reports/:id` `{ reported }` flags or unflags one (400 for an id that is neither) and returns the ids.
- `GET /api/facts/random` — `{ id, topicId, title, level, text }` (`level`: `basic` | `advanced`): one random fact from topics whose status is `in_progress` (404 if none).
- Ids contain `/` and are sent URL-encoded.

## Program tree and IDs
- Levels: era (`#`) → period (`##`) → topic (`###`) → point (top-level `-` bullet under a topic).
- Nested bullets (`  -`) are details of a point, shown in the side panel.
  - Exceptions are the nested bullets `People:` and `Works:`. They are parsed into `point.people` (`{name, type}`) and `point.works` (`{title, type, date?, author?}`) instead of details. The format is in `conventions.md`.
- IDs:
  - era: folder name;
  - period/topic: `<folder>/<slug of the heading>`, where the slug drops the leading number and the trailing `(dates)`;
  - point: `<topicId>/<slug of the bullet text, first 60 chars>`;
  - duplicates get a `-2`, `-3` suffix.

## Data (tables `progress` and `note`)
- API shape: `{ items: { [topicOrPointId]: { status?, order, startedAt?, completedAt?, notes[] } } }`.
- `status` is `in_progress` or `complete`. A missing status means not started.
- Entries that have neither a status nor notes are pruned.
- `order` is used for topics only: it is the position of the topic group on the board, a float placed at the midpoint between neighbours.

## Status rules (`app/server/rules.ts`)
- A started point (in progress or complete) means its topic is at least in progress.
- Topic in progress means all its points are in progress or complete. Starting a topic puts its not-started points into in progress.
- Topic complete means all its points are complete.
- A point moved back to in progress reopens a completed topic.
- Removing a topic from the board removes its points too. A point can't be removed alone: removing a point removes its topic.
- Notes are kept on removal.
- An era or period applies the change to every topic beneath it. A bulk start skips topics that are already started.
- A topic is never auto-completed when all its points are done; the user marks it complete.
- `normalize()` runs on server start and brings saved data in line with these rules.

## Tests (`tests/<topicId>.json`)
- Optional self-check test per topic. The path mirrors the topic id, e.g. `tests/03_Middle_Ages/the-barbarian-kingdoms-of-the-west.json`.
- Shape: `{ title, questions: [{ id, level, q, options[], answer (index of correct option), explain?, points? }] }`; `points` — ids of the points the question tests (`tests.md` → Points), also on slots.
  - `level` is per question: `easy` | `medium` | `hard`. Definitions, target size and writing rules: `tests.md`.
- Optional `match` — the drag-and-drop connections test: `{ rounds: [{ kind?, title, hint?, slots: [{ label, level, answers[], ids[] }] }], wiki? }`; `ids` are the cards' ids, parallel to `answers`; `level` is the slot's difficulty (`tests.md` → slot levels), shown as a dot in its difficulty colour next to the slot label or the year.
  - `kind` groups rounds across topics. The set is fixed (`KINDS` in `src/testMix.ts`); each kind has one meaning of slot → card, and its title/hint come from `KINDS`, not from the file:
    - `dates`: year → event; shown as a timeline: years in order on a line, without slot pictures;
    - `kinship`: relation description → person;
    - `creators`: author → work;
    - `deeds`: person → what they did, conquests included (e.g. «Взял Иерусалим (614)»);
    - `dynasty`: dynasty → its rulers, several per slot;
    - `capitals`: state → capital.
  - A round without a kind, or with an unknown one, keeps its own title and is never mixed (e.g. «Кто из какого народа», «Старый и новый обряд»).
  - A slot is a box; its capacity is `answers.length`. The round's cards are all its answers, shuffled; card texts must be unique within a round.
  - `wiki` maps a card or slot text to an English Wikipedia page title. Pictures are fetched in the browser (`src/wikiThumbs.ts`): one `api.php?prop=pageimages` request per 50 titles, because per-title REST calls hit 429. Results are cached in localStorage; on failure cards show coloured initials.
- Read on every request, like the program. Answers are saved for scoring (below).
- New questions and rounds are added with `scripts/tests-add.ts` (`tests.md` → How to add).
- **Mixing** (`src/testMix.ts`), done in the client from the chosen topics' tests:
  - Questions and match slots of the points left out are dropped first (`filterPoints`; an item stays if any of its points is chosen, an item without points always stays), then those of other levels (`filterLevels`); a round left without slots is dropped, so one mixed round may hold slots of several levels.
  - Questions: the requested total is split equally between topics; the remainder goes to random topics, and a topic's shortfall goes to topics with spare questions. Options and order are shuffled.
  - Visual rounds: rounds are grouped by `kind`; groups spanning more topics are taken first (random tie-break). Each group becomes one round of up to 8 slots and 16 cards, with slots split equally between its topics. A slot whose label or answer already is in the round is skipped, so cards stay unique. `wiki` maps are merged.
  - Noise cards (`addDecoys`, `decoys` of a round): a round with fewer than 5 cards (`MIN_CARDS`) gets random cards of the same sort up to 5: of rounds of the same `kind` in any topic (unfiltered), or, for a round without a kind, its own cards left out of the test (solved, other levels or points). Cards of a slot whose label is in the round are never taken, as they would be right. They fit no slot, have no ids and are never sent; their translations and `wiki` come along. Start loads the tests of the other topics when there are visual rounds.

## Scores (`server/scores.ts`, table `answer`)
- Every judged answer is logged with its topic and points; a topic's score is the sum. Points are computed by the server.
- Points are set in `PROGRESS.points` (Progress config below); currently:
- Question: right +3 easy / +4 medium / +5 hard, wrong −2, unanswered 0 (not sent).
- Match card: in its slot +3, in another slot −2, left in the pool 0 (not sent).
- An item scores until it is first answered right: each wrong answer before that is −2, the first right one gives the points; later answers are ignored.
- Sent when judged: «Instant» — on pick; «Check at end» — on Check, the answered questions not yet sent; a match round — on its Check (Retry round sends again).
- Scores are per topic; a point has its own share of them (Points below).
- Main-page tree colours topic rows that have answers by score (era and period rows by the average over all their topics, untouched ones as 0; their pill shows the sum; point rows take their own colour, without a pill: Points below) and shows the score in a pill (`ExplorerTree.tsx`, prop `tinted`; colours: Progress config below). Untouched topics stay plain. A coloured folder tints its whole block, so the gaps between its rows take its colour. The explorer's background is `--tree-bg` (the page background). The tree uses tints: `treeTint` % of the level colour mixed into `--tree-bg` (`scoreTint`); the tints are light in both themes, so their text is dark (`--tint-text`). Rows are not tinted on the tests page.
- Progress dots (`ScoreDot.tsx`) replace the status dots everywhere — tree (nodes with a status, also on the tests page), board point cards, the side panel's list of points / contents: the level colour of `colorScore` (a point its own, a folder the average of its topics, no answers = level 0).
- Demo of the scale: `npm run dev:demo` runs the app on `app/data/demo.db` (git-ignored, never exported): a copy of the real database plus one answer `demo-N` per topic without answers, from −20 to 1000 (`server/demoDb.ts`). Built on first start; `npm run demo:reset` rebuilds it from the current real database. Stop `npm run dev` first: both use ports 3001 and 5173.

## Points (`server/scores.ts` → `pointStats`)
- A point's score is the sum of the answer points of its items; an item of k points gives each 1/k, so the points of a topic sum to its score. "X/Y" is items solved / tied.
- Colour (`pointScore`): the point's score × N, N = the points of its topic that have tests, on the usual level scale. So a point's thresholds are the topic's divided by N, and the average over the points is the topic's score. Points without tests have no colour.
- A weak point (`isWeakPoint`): with tests and below its topic's average (score × N < topic score).
- Side panel: each point of a topic has its dot and "X/Y"; «Weak first» sorts by point score, points without tests last. A selected point shows "solved X of Y" and its own score at the bottom.
- Tree: a point row is tinted by its own score while its topic has answers.
- Tests page: click a topic of the test to open its points: checkboxes (setup `skip`: topic → points left out), the dot, "X/Y" and the number of questions; «All» and «Only weak». The topic's counts follow the choice.
- Stats are refetched with the scores after every sent answer.

## Progress config (`src/progress/`)
- **All progress settings are in one object, `PROGRESS` in `src/progress/config.ts`** (plain data, read by the client and by `server/scores.ts`):
  - `points` — points for a right answer per level and for a wrong one;
  - `levels` — score thresholds and their OKLCH colours (ascending), `negative` — colour below 0;
  - `headerScale` — header bar percent → score whose colour is there;
  - `treeTint` — share of the level colour in tree rows, %;
  - `success`, `difficulty`, `stars` — score whose colour marks right answers (top level), each test difficulty, and match stars. `levelVars()` turns them into the CSS variables `--success`, `--easy`/`--medium`/`--hard`, `--star`, set on the root in `main.tsx`.
- **All progress colours and calculations are in `src/progress/index.ts`:** `levelColor`, `scoreStyle`, `scoreTint`, `progressBackground`, `topicMax` (second-to-last level threshold, now 250), `topicsOf`, `nodeScore` (`sum` / `avg` of a node's topics), `colorScore` (score that colours a node), `pointScore`, `isWeakPoint`, `overallProgress`. Dots: `components/ScoreDot.tsx`.
- Rule: anything that shows progress takes its colours, thresholds and numbers only from `progress/`, with no constants of its own.

The levels are one colour scale for scores. Between thresholds colours are interpolated in OKLCH (hue on the shorter arc); the colour deepens with the level. Current values:

| Stop | Colour | Used by |
|---|---|---|
| below 0 | grey | scores |
| 0 | pale pink | scores |
| 10 | pink | scores |
| 50 | yellow | scores |
| 100 | green | scores |
| 250 | light blue | scores |
| 500+ | deep blue | scores |


## Facts (`facts/<topicId>.json`)
- Optional set of facts per topic; the path mirrors the topic id, like tests.
- Shape: `{ title, basic: string[], advanced: string[] }` (levels and writing rules: `facts.md`). Read on every request.
- The fact is picked uniformly across all facts of both levels of in-progress topics. Points' statuses don't count.

## Notes
- Notes can be attached to a topic or a point.
- They can be added or edited only while that node's own status is `in_progress`; otherwise they are read-only.

## UI
- **Header:** the logo, the tests button and the language switch over a progress bar. Progress counts only course topics (`overallProgress`): each adds its score clamped to 0…`topicMax()` (the second-to-last level, now 250, light blue; more doesn't count), and 100 % = course topics × `topicMax()`. The filled part shows a fixed full-width scale of the level colours (`headerScale`; now pink 0 % → yellow 30 % → green 60 % → light blue 80 % → deep blue 100 %), so 5 % is pink and 75 % runs pink → yellow → green; the rest is the panel colour. The exact numbers are in the tooltip.
- **Tree:** filter, expand state kept in localStorage, a `done/total` counter per folder.
  - Any node can be dragged to the board.
  - Dropping a card on the tree removes it from the board.
- **Course marks**: ★ by the title of course topics in the tree, the board and the test columns, ★ with the number of course topics on eras and periods. Neutral grey, except on the board header, where it takes the topic's level colour. The server sets `course` on a course topic and its points (`conventions.md` → Course).
- **Board:** two columns without headers, in progress on the left and complete on the right; each shows topic groups — a topic header followed by a separate card for each of its points that has that column's status.
  - A topic with some completed points appears in both columns. Its header is dimmed in Complete until the topic itself is complete.
  - Drag a header to move the whole topic; drag a card to move one point.
- **Side panel:** a point's «Topic» link, the node's points or children, details, and notes (no status or course badge; status changes only by drag and drop).
  - People and Works sections (`PeopleWorks.tsx`) appear for topics and points only, grouped by type.
  - A point shows its own lists.
  - A topic shows the union of its points' lists:
    - people and works are deduped by id;
    - `×N` marks an entry that appears in N points.
  - Films above the score (`Films.tsx`): films of the node, its people and works: four sorts, the first 5 with «Show all»; hidden when there are none (`films.md` → Side panel).
  - Score at the bottom: a topic shows its score, a point its own, an era or period the sum of its topics. Hidden when no topic beneath has a test or answers.
- **Tests page** (`TestsPage.tsx`): the "Tests" button at the top right of the header opens `#/tests` (clicking again closes it).
  - Setup: on the left, the program tree with only topics that have tests (no points), tinted by score. Next to it, the column of in-progress topics (`TestPickColumn.tsx`, board order). Each row shows its path, ★ for a course topic, and its score colour and points. Its «Complete» button opens a second column with the complete topics; the open state is remembered. A column row is dragged or added with «+»; «All» adds every topic of the column that has a test. Topics without a test are faded and cannot be added; added ones are outlined, in the columns with «−» to remove them, in the tree with ✓, where an era or period shows ✓ with the number of its added topics. On the right are the chosen topics (initially empty, ★ for course topics). Drop a topic, period or era anywhere on this panel to add its test topics; ✕ removes one; each row shows easy/medium/hard question counts. Tick the levels (Easy / Medium / Hard checkboxes, all by default; none leaves 0 questions, so only visual rounds), optionally tick «Only not yet answered right» (drops solved questions and match cards; a slot or round left empty is dropped; right answers in this session count at once, so Retry skips them), set the number of questions and of visual rounds (clamped to the max available) and press Start. The setup is kept in localStorage.
  - Then the quiz block, then the visual block; a block with 0 items is skipped. "Setup" returns to the setup.
- **Quiz** (`TestPage.tsx`): each question shows its level badge (`LevelBadge`, in the difficulty colour: easy yellow, medium green, hard light blue; `PROGRESS.difficulty`) and topic. Retry picks a new set with the same settings. "Next: Connections →" appears after Check when there are visual rounds.
  - Modes (toggle in the quiz header, kept in the setup): «Check at end» — answers are judged on Check; «Instant» — a question is judged and locked as soon as it's answered. Switching mid-quiz never unlocks a judged question.
  - A judged question gets a coloured border and a verdict badge: ✓ Correct, ✗ Wrong or — Not answered (unanswered ones only after Check); the right option is highlighted and the explanation is shown.
  - After Check: the score and the ✓ / ✗ / — counts.
- **Match test** (`MatchTest.tsx`): takes the mixed rounds. One round at a time, step buttons on top (stars once checked, a flag for results). Drag cards from the pool into boxes (HTML5 DnD); dropping into a full box returns its last card to the pool; clicking a placed card returns it. Check marks cards ✓/✗ and shows the missing answers faded; a perfect round fires confetti. A noise card belongs in the pool: in a box it is marked ✗ and counts as placed, so the progress bar does not give it away. Stars: 3 = 100%, 2 = ≥70%, 1 otherwise.
- **Fact popup** (`FactPopup.tsx`): on every page load shows a random fact in a plain Mantine modal (compound `Modal.Root`), without a level badge or effects. "Another fact" loads another; Esc, backdrop click or "Close" close it. No in-progress topic with facts, or an error, means no popup.
- **Report** (`ReportButton.tsx`, state in `src/reports.ts`): a small flag on each quiz question (right of the topic line) and in the fact popup (left of the buttons). One click flags the item as wrong (filled red flag), a second click unflags it. Flags are kept in the table `report` (`database.md`); `npm run reports` lists them with their texts.
