# Database

SQLite is the source of all content and progress: `app/data/learner.db` (git-ignored). Schema: `app/server/schema.sql`.

`programm/`, `tests/`, `facts/`, `entities/`, `i18n/` and `app/data/progress.json` are the files it was imported from. The app no longer reads them; editing them changes nothing.

## Model
- Entities: `node` (era → period → topic → point), `person`, `work`, `question`, `match_round`, `match_item` (slots and cards), `fact`.
- Ids are permanent and don't follow the text.
- Texts are in `<entity>_text`, one row per language. Source language: program, people and works EN; tests and facts RU.
  - `rev` grows with each change of a text; a translation's `src_rev` is the source's `rev` it was made from. If they differ, the translation is outdated and the source is shown.
  - `status`: `draft` or `checked`.
- `qid` is the Wikidata id; `wiki_link` maps it to article titles per language, so links don't depend on the language. `qid` NULL with `qid_checked` = 1 means no item exists.

## Export (`data/`)
- One JSON file per table, one row per line, sorted by key. Git holds the export, not the database.
- Progress and notes are exported after every change; content only by `npm run db:export`. Run it before a commit.
- A missing database is restored from the export on server start.

## Commands (in `app/`)
- `npm run db:export`
- `npm run db:import` — content from the export; refuses if the database has unexported content changes. `-- --progress` replaces progress too. Stop the server first.
- `npm run db:check` — missing and outdated translations, duplicate options and cards.
- `scripts/db-import-legacy.ts` — the one-time import with reconciliation; never overwrites a database.
- `DB_FILE` opens another database (it is never auto-exported); `EXPORT_DIR` changes the directory for the commands.
