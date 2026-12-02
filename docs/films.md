# Films

Feature films and series about the topics. Filled for the Middle Ages (50).

## What gets in
- `historical` — real people or events; `legend` — legends and fantasy with historical figures; `adaptation` — films of works of literature. No pure fiction that is merely set in the era.
- Films, miniseries and series. Topics without a worthy film stay empty.

## Tables
- `film`: kind, genre, years, original title, IMDb id and rating, `accuracy`, `work_id` (the same film as a work of the program).
- `film_text`: title, director (for some series, the creator), description, `accuracy_note`. Source language RU.
- `film_source`: what the description and the accuracy are based on.
- Links: `film_node` (`main` = 1 is the node the film fits best), `film_person` (depicted / director / other, e.g. the author of the source), `film_work` (adaptation / depicted / source), `film_fact`, `film_question`, `film_match_item` (only what the film really shows).

## Ratings
- IMDb: the official dataset, with its date in `imdb_date`.
- Accuracy, historical films only: 5 close to the sources, 4 small liberties, 3 right outline with noticeable fiction, 2 serious distortions, 1 almost fiction. It needs a note and a source; NULL when there is nothing to judge by.

## Side panel
- A node's films: `film_node` of the node and everything beneath it (direct), then films that share a person (any role) or a work with them, including `film.work_id`. Links don't go down: a topic doesn't take its period's films.
- The program sends the film ids of each node (`films: { direct, related }`, `attachFilms` in `server/db.ts`); the films themselves come once from `GET /api/films`.
- Sort (`Films.tsx`, kept in localStorage): «By topic» (default: direct first, then through people and works), «Rating» (IMDb), «Accuracy» (unrated last), «Films first» (film → miniseries → series). Ties go by IMDb rating, then votes.
- The first 5 are shown; «Show all» / «Collapse» toggles the full list (resets when another node is opened).
- Title → Wikipedia (UI language, else the other one, marked), rating → IMDb. The description and the accuracy note are tooltips.

## Adding or updating
`scripts/films.ts push <films.json> [--ratings <title.ratings.tsv.gz> <date>] [--dry]` in `app/`; format in the file header. Films are matched by Wikidata id, links are replaced, `checked` texts are never overwritten. Then `npm run db:check` and `npm run db:export`.
