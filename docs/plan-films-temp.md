# Plan: historical films (Middle Ages)

Decisions: IMDb rating + historical accuracy (1–5); 40–50 items; history, legends, adaptations of medieval literature, series; no pure fiction set in the era; database only, no UI. New people and works are not created.

- [x] 1. Read the Middle Ages content from the database
- [x] 2. Check unexported changes and the server; back up the database
- [x] 3. Schema (migration 3), export, check, `scripts/films.ts` — on a copy first
- [x] 4. Research and fill the data; dry run; write to the copy
- [x] 5. Verify (types, check, schema equality, round trip, repeated push, bad input), then write to the real database and export
- [x] 6. Docs; suggest a commit
