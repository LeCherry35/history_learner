# Plan: facts for all Middle Ages topics

Goal: `facts/03_Middle_Ages/<slug>.json` for every topic of `programm/03_Middle_Ages/program.md`, by the rules in `facts.md` (20 basic + 20 advanced).
The slug comes from `slugify` in `app/server/parseProgram.ts`. The title is the one in the topic's test, if there is a test.

## Per topic
1. Read the topic's points in the program.
2. Write the file, covering all points evenly.
3. Mark it below.

## Progress (77 topics)
- [x] 1.1–1.3 (done before this task)
- [x] 1.4–1.13
- [x] 2.1–2.15
- [ ] 3.1–3.26
- [ ] 4.1–4.23

Topics done in unfinished ranges: 3.1–3.8

## Final steps
- [ ] Validate all files: JSON parses, 20 + 20, no exact duplicates, every file name matches a topic id.
- [ ] Update `changelog.md` (Facts section).
- [ ] Remove this plan, suggest a commit.
