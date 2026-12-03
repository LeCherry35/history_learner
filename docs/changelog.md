# Changelog

## Unreleased
- **Scores**: test answers are saved in the database (table `answer`) and earn points per topic: +3/+4/+5 for a right easy/medium/hard question, +3 for a right match card, −2 for a wrong one, until the item is first answered right. The score is shown at the bottom of the side panel. Rules: `app.md` → Scores.
- Topics with answers in the explorer tree are coloured by score and show it (grey below 0, then pink → yellow → green → light blue → deep blue at 500; thresholds 10 / 50 / 100 / 250 / 500).
- All progress settings (answer points, level thresholds and colours, header scale, tree tint, fact levels) are in one config, `app/src/progress/config.ts`; colours and calculations in `app/src/progress/` (`app.md` → Progress config).
- Status dots (tree, board, side panel, tests page) now show the progress colour of their topic. The random fact popup is a plain modal without a level badge.
- The board columns have no headers or coloured top bars.
- The header is an overall progress bar over the course topics only (each counts up to the light blue level, 250 points; course topics × 250 = 100 %) filled with the level colours; the subtitle is gone.
- **Levels of visual slots**: every box of a visual round is easy, medium or hard (a dot in its colour); the level checkboxes filter them, so one round can mix levels. Schema version 5; old slots are medium until reviewed.
- **Course tests** (RU, draft; `tests.md` → Target size): all 25 course topics of the Middle Ages have understanding questions and levelled visual rounds. The first 5 (1.1, 1.6, 1.11, 2.2, 2.9) got +10 easy, +5 medium, +5 hard and 2 rounds each; 6 more full topics +20 easy (→ 30/10/10) and levels for their old slots; the 14 topics that had no test got 30/10/5 questions and 18 slots (10/5/3). Written by subagents one topic each and checked before writing (`questions.md` → Instructions for agents); new topic files in `app/data/tests-new/`, added with `scripts/tests-add.ts`.
- **Points of questions**: questions and visual slots are tied to 1–3 points of their topic (schema version 6, `scripts/tests-points.ts`). Points have their own score (an item's points split among its points) and colour (topic thresholds divided by the number of points), "solved/total" in the side panel and the tree, with «Weak first» (below the topic average); on the Tests page a chosen topic opens into its points to pick, with «Only weak» (`app.md` → Points).
- **Noise cards**: a visual round with fewer than 5 cards is padded up to 5 with cards of the same sort (same kind, or the round's own cards left out); they fit no box and earn nothing (`app.md` → Tests → Mixing).
- **Report**: a small flag on quiz questions and in the random fact popup marks the item as wrong in one click (a second click unflags it). Kept in the table `report` (schema version 7, exported with progress); `npm run reports` lists the flagged items with their texts.
- Quiz: the whole row of an option is clickable. «Start» shows a spinner while the other topics load and doesn't start a second test on another click.
- Test setup option «Only not yet answered right»: skips questions and visual cards already answered right.
- **RU/EN interface and content**: language switch, all content in SQLite (`database.md`). Reviewed and translated so far: Middle Ages 1.1–2.15 (28 topics); elsewhere the source language is shown where there is no translation. Procedure: `translation.md`.
- 8 new "why / how" questions (q884–q891) in Middle Ages topics.
- **Films**: 50 films and series about the Middle Ages with IMDb ratings, historical accuracy, descriptions (RU/EN) and links to topics, people, works, facts, questions and cards; the side panel shows the films of a node, with four sorts and «Show all» (`films.md`). Schema version 3.
- **Basic course**: 107 topics of all six eras, marked in the tree, the board and the side panel (`conventions.md` → Course). Schema version 4.
- **Tests page**: columns of in-progress topics and, on a button, complete topics to drag or add («+», «+ All») into the test; course marks and score colours in the columns and the tree, ★ in the chosen topics; added topics are outlined, with «−» to remove in the columns and ✓ in the tree (eras and periods show ✓ and their count).
- Schema version 2 with automatic migration of an existing database.
- **New look**: one minimalist, almost monochrome style on Mantine with the Inter font and Tabler icons instead of emoji; light and dark themes follow the system. Colour comes only from the progress levels and red: right answers in deep blue, difficulties yellow / green / light blue; course stripes and the side panel's status and course badges are gone (`conventions.md` → UI).

## 1.0 — 2026-12-01 (first version)

### Study program
- `programm/`: six eras, from the Ancient World to Contemporary History, each with its own `program.md`. Each era is split into periods, topics and points; the format is in `conventions.md`.
- Points can list `People:` and `Works:`.

### Learner app (`app/`)
- A React + TypeScript client (Vite) and an Express server. Progress is saved in `app/data/progress.json`. Details: `app.md`.
- **Explorer tree** of the program:
  - a filter;
  - expand state that is remembered;
  - a `done/total` counter per folder;
  - drag and drop onto the board.
- **Board** with In Progress and Complete columns. It shows topic groups with point cards; whole topics or single points can be dragged.
  - Status rules keep topics and points consistent. A topic is never completed automatically.
- **Side panel**:
  - status buttons;
  - points and details;
  - People and Works for a point, or merged across its points for a topic.
- **Notes** on topics and points. They can be edited only while the node is in progress.

### Tests
- A **Tests page** (`#/tests`):
  - Pick topics by dragging topics, periods or eras from the tree.
  - Choose levels with Easy / Medium / Hard checkboxes.
  - Set the number of questions and visual rounds.
  - The setup is remembered.
- A **quiz** mixed from the chosen topics:
  - every question shows its level badge;
  - two modes, «Check at end» and «Instant»;
  - verdicts, explanations and a score.
- A **visual connections test**:
  - Drag cards into boxes. Rounds are mixed by kind: dates (shown as a timeline), kinship, creators, deeds, dynasty, capitals.
  - Pictures come from Wikipedia.
  - Each round earns 1–3 stars, and a perfect round fires confetti.
- **Test content**:
  - All Middle Ages topics of periods 1 and 2 (28 topics) have 10 easy, 10 medium and 10 hard questions each, plus visual rounds.
  - Two more topics have partial tests: the Salian and Staufer Holy Roman Empire, and Russia under the first Romanovs.
  - Writing rules: `tests.md`.

### Facts
- A **random fact popup** appears on page load. It draws from in-progress topics and has two levels («Основы» / «Глубже»); "Ещё факт" shows another.
- Facts exist for 36 of 77 Middle Ages topics: periods 1 and 2 in full, and 3.1–3.8. Writing rules: `facts.md`.
