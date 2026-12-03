# Database

SQLite is the source of all content and progress: `app/data/learner.db` (git-ignored). Schema: `app/server/schema.sql`.

`programm/`, `tests/`, `facts/`, `entities/`, `i18n/` and `app/data/progress.json` are the files it was imported from. The app no longer reads them; editing them changes nothing.

## Model
- Entities: `node` (era → period → topic → point), `person`, `work`, `question`, `match_round`, `match_item` (slots and cards; a slot has a `level`), `question_point` and `match_item_point` (the points a question or slot tests, schema version 6), `fact`, `film` (`films.md`).
- `course_topic` — topics of the course with their level (`conventions.md` → Course). Content, so it is exported.
- Ids are permanent and don't follow the text.
- Texts are in `<entity>_text`, one row per language. Source language: program, people and works EN; tests, facts and films RU.
  - `rev` grows with each change of a text; a translation's `src_rev` is the source's `rev` it was made from. If they differ, the translation is outdated and the source is shown.
  - `status`: `draft` or `checked`.
- User data: `progress`, `note`, `answer` (log of test answers with points, `app.md` → Scores), `report` (questions and facts flagged as wrong, schema version 7; `app.md` → UI → Report).
- `meta.schema` is the schema version; `openDb` upgrades an older database through `MIGRATIONS` in `server/db.ts`. A schema change goes both into `schema.sql` and into a new migration.
- `qid` is the Wikidata id; `wiki_link` maps it to article titles per language, so links don't depend on the language. `qid` NULL with `qid_checked` = 1 means no item exists.

## Export (`data/`)
- One JSON file per table, one row per line, sorted by key. Git holds the export, not the database.
- Progress, notes, answers and reports are exported after every change; content only by `npm run db:export`. Run it before a commit.
- A missing database is restored from the export on server start.

## Commands (in `app/`)
- `npm run db:export`
- `npm run db:import` — content from the export; refuses if the database has unexported content changes. `-- --progress` replaces progress, notes, answers and reports too. Stop the server first.
- `npm run db:check` — missing and outdated translations, duplicate options and cards, wrong course rows.
- `scripts/course.ts list` / `set <level> <file> [--dry]` — shows or replaces the topics of a course level; a line of the file is `03 1.6` (era, topic number). Export afterwards.
- `npm run reports` — reported questions and facts with their topic and source texts; `-- --clear <id>` unflags one after it is fixed.
- `scripts/films.ts` — adds and updates films (`films.md`).
- `scripts/tests-add.ts <topicId> <file> [--dry]` — adds questions and visual rounds to a topic and sets levels of its slots (`tests.md` → How to add).
- `scripts/tests-points.ts <topicId> --show | <file> [--dry]` — ties the questions and slots of a topic to its points (`tests.md` → Points). `db:check` counts items with points and errors on a point of another topic.
- `scripts/db-import-legacy.ts` — the one-time import with reconciliation; never overwrites a database.
- `npm run dev:demo` / `npm run demo:reset` — the demo database `app/data/demo.db` (`app.md` → Scores).
- `DB_FILE` opens another database (it is never auto-exported); `EXPORT_DIR` changes the directory for the commands.
