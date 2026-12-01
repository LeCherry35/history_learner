# Plan: internationalization (RU/EN) on SQLite

## Decisions
- SQLite (`node:sqlite`, no dependency) is the source of content; git holds a JSON export, one file per table, from which the DB is rebuilt.
- Translations belong to entities (`<entity>_text`: entity, language, status draft/checked, `rev`, `src_rev`). An outdated or missing translation → the source text is shown.
- Ids are permanent. Nodes keep their current slugs, so progress and localStorage keep working.
- Language-independent link = Wikidata QID. No article in the UI language → the other language with a label. Links only in the program side panel.
- Switching the language must not reset anything.
- Markdown and JSON sources stay until the import is reconciled and seen in a browser; their removal needs the user's confirmation.
- Content is checked and translated one topic per subagent, up to 3 in parallel. Only the main agent exports and commits.
- Facts for 3.9–4.23 are out of scope (`plan-middle-ages-facts-temp.md`).

## Done before SQLite
- UI dictionaries, RU | EN button, components (not seen in a browser yet), API localization, `ruDate`, parser fix (ids unchanged).
- Automatic Wikidata pass over all eras: 5883 of 6765 people, 3068 of 5720 works, all unchecked. Rejected matches need review.
- Russian titles of 03 (359 nodes).

## Steps
- [x] 1. Commit the current state
- [x] 2. Schema (`app/server/schema.sql`), approved by the user
- [x] 3. Import and reconciliation: 0 differences; Markdown rebuilt from the DB equals the sources (4135 lines); Russian names recomputed
- [x] 4. Server on the DB, `db:export`, `db:import`, `db:check`
  - [ ] browser check
  - [ ] remove old sources and scripts (`programm/`, `tests/`, `facts/`, `entities/`, `i18n/`, `progress.json`, `entities.ts`, `check-i18n.ts`, `db-import-legacy.ts`, file part of `server/i18n.ts`): only with the user's confirmation
- [ ] 5. `topic.ts` on the DB; one trial topic shown to the user, then subagents: 03, 04, 02, 05, 06, 01. After each batch: compare the DB with the last export (changed sources, rows outside the topics, QIDs), `db:check`, export, commit
  - [x] 03: 1.1–1.13, 2.1–2.6
  - The user asked for the whole of the Middle Ages (77 topics), in batches of 3, without stopping between batches. In progress: 2.7, 2.8, 2.9
  - Open: q559 names al-Hakim and so gives its answer away; q28 (Alfred's preface) and the number of kings in f32 are from memory; w1422 runic graffiti dated 9th c. though the Varangian Guard is of 988
  - Open: 2.1 lists the Ottonian Lothair Cross under the coronation of 800; Samanid Mausoleum is given to Ismail as author; Calendar of Córdoba dated 961 though Arib's work is of 973
  - Open: f117 (Cassiodorus' age) and f506 (Dantidurga's feast) not confirmed by a lookup; 1.11 lists works and people after 755 and Three Hundred Tang Poems (1763)
  - Open: w1206 Covenant of Umar points to Q1131209 (Umar's Assurance, fits the date 637), but its name is an alias of Q17001895 (Pact of Umar); Kalila wa Dimna is given to Borzuya though it is the Arabic version
- [ ] 6. Docs: new `i18n.md`, `database.md`; `index.md`, `app.md`, `facts.md`, `tests.md`, `conventions.md`, `notes.md`, `limitations.md`, `changelog.md`; remove this plan before merging
