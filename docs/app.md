# Learner app (`app/`)

A local web app for working through the study program. It has three parts:
- an explorer tree of `programm/`;
- an In Progress / Complete board;
- notes on topics and points.

## Run
- Dev: `cd app && npm install && npm run dev`, then open http://localhost:5173.
  - The API runs on :3001; Vite proxies `/api` to it.
- Production-style: `npm run build && npm start`, then open http://localhost:3001.
- The `DB_FILE` env var overrides the database path, e.g. for tests.

## Architecture
- **Client:** React + TypeScript (Vite), in `app/src`.
- **Server:** Express, run with tsx, in `app/server`.
- **Storage:** SQLite, see `database.md`. The file paths and shapes below describe the former files; the API shapes are unchanged.
- **Program loading:** read from the database on every request. Edits show up after a page reload.
- **Mutations:** every mutation returns the full progress state, and the client replaces its state with it.

## API (`app/server/index.ts`)
- `GET /api/program` — the program tree.
- `GET /api/progress` — the full progress state.
- `PUT /api/progress/:id` `{ status | null, order? }` — sets a status through the status rules.
- `POST /api/progress/:id/notes` `{ text }`, `PATCH|DELETE /api/progress/:id/notes/:noteId` — manage notes.
- `GET /api/tests` — topic ids that have a test.
- `GET /api/tests/:id` — the topic's test (404 if none).
- `GET /api/facts/random` — `{ topicId, title, level, text }` (`level`: `basic` | `advanced`): one random fact from topics whose status is `in_progress` (404 if none).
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
- Shape: `{ title, questions: [{ level, q, options[], answer (index of correct option), explain? }] }`.
  - `level` is per question: `easy` | `medium` | `hard`. Definitions, target size and writing rules: `tests.md`.
- Optional `match` — the drag-and-drop connections test: `{ rounds: [{ kind?, title, hint?, slots: [{ label, answers[] }] }], wiki? }`.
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
- Read on every request, like the program. Results are not saved.
- **Mixing** (`src/testMix.ts`), done in the client from the chosen topics' tests:
  - Questions are first filtered by the chosen levels (`filterLevels`); visual rounds are not.
  - Questions: the requested total is split equally between topics; the remainder goes to random topics, and a topic's shortfall goes to topics with spare questions. Options and order are shuffled.
  - Visual rounds: rounds are grouped by `kind`; groups spanning more topics are taken first (random tie-break). Each group becomes one round of up to 8 slots and 16 cards, with slots split equally between its topics. A slot whose label or answer already is in the round is skipped, so cards stay unique. `wiki` maps are merged.

## Facts (`facts/<topicId>.json`)
- Optional set of facts per topic; the path mirrors the topic id, like tests.
- Shape: `{ title, basic: string[], advanced: string[] }` (levels and writing rules: `facts.md`). Read on every request.
- The fact is picked uniformly across all facts of both levels of in-progress topics. Points' statuses don't count.

## Notes
- Notes can be attached to a topic or a point.
- They can be added or edited only while that node's own status is `in_progress`; otherwise they are read-only.

## UI
- **Tree:** filter, expand state kept in localStorage, a `done/total` counter per folder.
  - Any node can be dragged to the board.
  - Dropping a card on the tree removes it from the board.
- **Board:** each column shows topic groups — a topic header followed by a separate card for each of its points that has that column's status.
  - A topic with some completed points appears in both columns. Its header is dimmed in Complete until the topic itself is complete.
  - Drag a header to move the whole topic; drag a card to move one point.
- **Side panel:** status buttons, the node's points or children, details, and notes.
  - People and Works sections (`PeopleWorks.tsx`) appear for topics and points only, grouped by type.
  - A point shows its own lists.
  - A topic shows the union of its points' lists:
    - people are deduped by name;
    - works are deduped by title + author;
    - `×N` marks an entry that appears in N points.
- **Tests page** (`TestsPage.tsx`): the "📝 Tests" button at the top right of the header opens `#/tests` (clicking again closes it).
  - Setup: on the left, the program tree with only topics that have tests (no points); in the center, the chosen topics (initially empty). Drag a topic, period or era there to add its test topics; ✕ removes one; each row shows easy/medium/hard question counts. Tick the levels (Easy / Medium / Hard checkboxes, all by default; none leaves 0 questions, so only visual rounds), set the number of questions and of visual rounds (clamped to the max available) and press Start. The setup is kept in localStorage.
  - Then the quiz block, then the visual block; a block with 0 items is skipped. "← Setup" returns to the setup.
- **Quiz** (`TestPage.tsx`): each question shows its level badge and topic. Retry picks a new set with the same settings. "Next: Connections →" appears after Check when there are visual rounds.
  - Modes (toggle in the quiz header, kept in the setup): «Check at end» — answers are judged on Check; «Instant» — a question is judged and locked as soon as it's answered. Switching mid-quiz never unlocks a judged question.
  - A judged question gets a coloured border and a verdict badge: ✓ Correct, ✗ Wrong or — Not answered (unanswered ones only after Check); the right option is highlighted and the explanation is shown.
  - After Check: the score and the ✓ / ✗ / — counts.
- **Match test** (`MatchTest.tsx`): takes the mixed rounds. One round at a time, step buttons on top (stars once checked, 🏁 for results). Drag cards from the pool into boxes (HTML5 DnD); dropping into a full box returns its last card to the pool; clicking a placed card returns it. Check marks cards ✓/✗ and shows the missing answers faded; a perfect round fires confetti. Stars: 3 = 100%, 2 = ≥70%, 1 otherwise.
- **Fact popup** (`FactPopup.tsx`): on every page load shows a random fact in a modal, with a level badge («Основы» / «Глубже»). "Ещё факт" loads another; Esc, backdrop click or "Закрыть" close it. No in-progress topic with facts, or an error, means no popup.
