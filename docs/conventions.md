# Conventions

## Language
- Everything in the repository is in English: folder names, file names, program content, code and docs.
- Exception: test content in `tests/` (questions, options, explanations) and facts in `facts/` are in Russian, at the user's request. Facts rules: `facts.md`.

## Program files (`programm/NN_Era/program.md`)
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
- The app parses this structure (see `app.md`). Keep the heading levels and bullet syntax intact.
- Progress is keyed by the text of headings and points (see `app.md`):
  - renumbering topics or changing their dates is safe;
  - renaming a heading or rewording a point detaches its saved progress and notes.
