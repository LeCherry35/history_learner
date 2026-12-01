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
  - [x] 03: 1.1–1.13, 2.1–2.9
  - The user asked for the whole of the Middle Ages (77 topics), in batches of 3, without stopping between batches
  - Current run (approved 2026-12-01), up to 3.8:
    - [x] commit 2.7–2.9 (content tables of `data/` only)
    - [x] `--partial` in `topic.ts`
    - [x] new questions q884–q888, q890: answer positions, distractors, names (q889 goes with 2.11, q891 with 2.14)
    - [x] 2.10, 2.11, 2.12 (most source fixes are from general knowledge, few looked up)
    - [x] 2.13, 2.14, 2.15
    - [ ] 3.1, 3.2, 3.3 (paused by the user 2026-12-02; agents stopped, nothing written to the database)
    - [ ] 3.4, 3.5, 3.6
    - [ ] 3.7, 3.8
    - [ ] docs, browser check
  - Open: q559 names al-Hakim and so gives its answer away; q28 (Alfred's preface) and the number of kings in f32 are from memory; w1422 runic graffiti dated 9th c. though the Varangian Guard is of 988
  - Open: 2.1 lists the Ottonian Lothair Cross under the coronation of 800; Samanid Mausoleum is given to Ismail as author; Calendar of Córdoba dated 961 though Arib's work is of 973
  - Open: f117 (Cassiodorus' age) and f506 (Dantidurga's feast) not confirmed by a lookup; 1.11 lists works and people after 755 and Three Hundred Tang Poems (1763)
  - Open: w1206 Covenant of Umar points to Q1131209 (Umar's Assurance, fits the date 637), but its name is an alias of Q17001895 (Pact of Umar); Kalila wa Dimna is given to Borzuya though it is the Arabic version
  - Open (2.10): p1477 Gerbert and p1492 Sylvester II are one man (Q172383); date of the Imperial Crown; Reichenau as origin of the manuscripts; whether Theophanu was Tzimiskes' niece
  - Open (2.11): Admonitions (m311, w1505) and the mantle (m313, w1507) given to one author; q177, q180: the right option is the longest; m280 "murderer of his brother"; w1503 QID null; identity of p1498 with the author of the legend
  - Open (2.12): Riverbank and Mount Kuanglu given as certain attributions in r50 and the program; Diamond Sutra: author is the sponsor Wang Jie, QID is the sutra, not the scroll; q412 options give the answer away; q402 weak option; w1520, w1521 null without a lookup; fall of Chang'an changed from 880 to January 881
  - Open (2.13): dates 894, 905, 1168, 1175 simplified or not checked; f462 order of events after 930; f466 eyebrows; f474 "as usually thought" not confirmed; type poem of Kokin Wakashū
  - Open (2.14): q240 (murals unfinished) not confirmed, f341 photo, f346, f350, f356 not looked up; date of El Castillo (w1548); w1546, w1547, w1550 QID null after a lookup; q224, f326 "restored the dynasty"
  - Open (2.15): 10th-c. mosque of Koumbi Saleh (q859, program) not confirmed; f1429 "according to al-Bakri" from memory; q838, q850 disputed war and date given as certain; q857 weak option; w1555 QID is the culture, not the ruins; w1557 null
- [ ] 6. Docs: new `i18n.md`, `database.md`; `index.md`, `app.md`, `facts.md`, `tests.md`, `conventions.md`, `notes.md`, `limitations.md`, `changelog.md`; remove this plan before merging
