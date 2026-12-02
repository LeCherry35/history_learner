# Conventions

## Language
- Everything in the repository is in English: folder names, file names, code and docs.
- Content is in SQLite in two languages (`database.md`): the source of the program, people and works is English, of tests, facts and films Russian. Translation rules: `translation.md`.

## Course
- The course is a selection of whole topics in program order. A topic belongs to one level, the one it enters the course at (`COURSE_LEVELS`); now only `basic`: 107 of 329 topics.
- `basic` holds the main line of every era, the main regions of the world and a little culture. Everything else is left for deeper levels.

## Program files (`programm/NN_Era/program.md`)
The files the database was imported from; the app no longer reads them. The content rules below (order, types, people and works) still apply.
- One folder per era, numbered `01`–`06`, with one `program.md` in each.
- Structure:
  - `# Era (dates)` followed by an intro;
  - `## N. Period (dates)`;
  - `### N.M. Topic (dates)`;
  - `-` points, with optional nested `  -` details.
- Primarily chronological. Cultural phenomena (art, thought, religion) are dated topics placed inside their period, not separate overview sections.
- Inside a topic, points go in this order: events → society → religion/thought → literature → art.
- Every point has two optional nested bullets: `People:` and `Works:`.
  - Format:
    ```
    - Hagia Sophia (537); San Vitale in Ravenna
      - People: Justinian I (ruler); Theodora (ruler); Anthemius of Tralles (architect)
      - Works: Hagia Sophia (architecture, 537, by Anthemius of Tralles & Isidore of Miletus); San Vitale (architecture, 547)
    ```
  - Entries are separated by `; `, so names and titles must not contain `;`. The last `(...)` of an entry is its tag. Parentheses inside the tag break parsing.
  - The tags are:
    - person: `(type)`;
    - work: `(type[, date][, by Author])`. Several authors are joined with ` & `.
  - Person types:
    - ruler, statesman, military, clergy, religious figure;
    - philosopher, scientist, writer, artist, architect, composer;
    - explorer, reformer, other.
  - Work types:
    - architecture, painting, sculpture, mosaic, artifact;
    - book, poem, drama, music, film;
    - document, other.
  - People repeat across points on purpose. Use one canonical spelling per person everywhere (e.g. "Charles V, Holy Roman Emperor", "Leonardo da Vinci"), because topic-level dedup uses the exact name.
  - Only people of the period, not modern scholars or discoverers. Prehistoric or anonymous points may have Works only.
  - Works are things made at the time. Later works about a period are fine only in the post-1914 era, where "later" is still the same era.
- Progress is keyed by node ids that never change with the text (`database.md`).
