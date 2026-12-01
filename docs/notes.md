# Notes

## Planned
- Grow the app into a learning tool with progress tracking, saved resources, and so on.
- Visual (match) tests need a deeper rework. The current 6 kinds (`app.md` → Tests) are a temporary minimum:
  - think through which kinds make sense, so that slots and cards within a kind are always comparable;
  - work through the topics' rounds and add more kinds;
  - make the visual test prettier and more engaging.
- Tests for Middle Ages 3.6 (Salians and Staufer) and Russia under the first Romanovs have levels assigned but are not topped up to 10/10/10 (`tests.md`).

- Link questions and match cards to points, so that scores are per point: a nullable `point_id` (or a link table for questions spanning several points), marked up topic by topic (≈891 questions, 822 cards). The answer log keeps item ids, so old scores will split by points without loss.

- Test topic picker: show topic statuses and let the user quickly pick the in-progress topics (the board's left column).

- Facts for Middle Ages 3.9–4.23 (41 topics) are not written yet; progress is in `plan-middle-ages-facts-temp.md`.

## Decisions to keep in mind
- Middle Ages facts were written by AI from general knowledge and not checked against sources.
- Progress is keyed by text slugs, not by position. When a heading or point is reworded, its progress becomes orphaned in `progress.json`. There is no migration or cleanup for this yet.
- A topic is never auto-completed when all its points are done, so there is no bouncing when a topic is reopened.
- The app is local-only, with no auth and a single user. Data is stored in SQLite (`database.md`).
- Scores are per topic for now, because tests are linked to topics. Match cards have no level and score like easy questions.
- The client reports only right/wrong; trusting it is fine for a local single-user app.
- People have no registry. Identity is the exact name string. A person's type can differ between points (e.g. Julius Caesar is a statesman in one point and a writer in another). In a topic's union, the first type seen wins.
- People/Works content was written by AI from general knowledge. Dates are approximate (`c.`). Attributions of ancient works follow tradition (e.g. Psalms → David). Anonymous works have no author.
