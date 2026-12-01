# Changelog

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
- Facts exist for the first three Middle Ages topics: the barbarian kingdoms, the Merovingians and Justinian. Writing rules: `facts.md`.
