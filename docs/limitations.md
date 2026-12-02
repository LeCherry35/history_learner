# Limitations

- `node:sqlite` is experimental in Node 22: it prints a warning, and its API may change.
- Only the server may write progress: it keeps it in memory and overwrites the tables on every change.
- The API sends a test's translations as source string → translation, so a string has one translation per test (`db:check` reports conflicts in cards).
- `checked` means read and checked by the model, mostly from general knowledge; only some claims were looked up.
- Wikidata ids and Russian names from the automatic pass are unchecked.
- IMDb ratings come from the official dataset, licensed for personal, non-commercial use; keep only the rows of our films. Kinopoisk has no open dataset, so its ratings are not stored.
- Film data is `draft`: accuracy was judged by the model mainly from Wikipedia and search excerpts. Links of depicted people were checked by name against the article text; links to facts, questions and cards, and the rest, were not checked one by one.
