# Tests: levels and writing rules

Data and mixing: `app.md` → Tests. Question types and what makes a good question: `questions.md`.

## Question levels (`level` field)
- **easy** — the core: main events, key rulers, capitals, famous works. What someone who read the topic once should know.
- **medium** — dates, causes and consequences, secondary figures, works and their authors, terms.
- **hard** — specific details, lesser figures, links to other topics, interpretation ("why", "what changed"); distractors are close.
- Every level mixes recall and understanding questions (`questions.md`); a level is set by how well-known and how exact the fact is, and how close the distractors are.

## Visual rounds: slot levels
Every slot (box) has its own level, so one mixed round can hold slots of different levels; the level checkboxes filter slots as they filter questions.
- **easy** — the best-known and most important dates, people and events of the topic.
- **medium** — less known but key ones.
- **hard** — deeper: secondary figures, exact dates, details.

## Points
Every question and every slot is tied to 1–3 points of its topic (tables `question_point`, `match_item_point`; a card takes the points of its slot). From the answers the app shows which points are weak, and on the Tests page points of a chosen topic can be left out (`app.md` → Points).
- Tie an item to the point or points whose content it tests: a date, person or work goes to the point that names it; a "why / what changed" question may span the 2–3 points it links.
- Not to every point it touches in passing: the fewer, the sharper the picture.
- A point left without items is fine but worth a look: `tests-points.ts` reports them.
- New questions and slots get `points` in the `tests-add.ts` file. Existing ones: `npx tsx scripts/tests-points.ts <topicId> --show`, then a file `app/data/tests-new/points/<slug>.json` `{ "q12": [1, 3], "m810": [2] }` (point numbers as `--show` prints them; every question and slot of the topic), `--dry`, then without it. One topic at a time, as below.

## Target size
A recommended baseline per topic, course or not; the real number may differ with the topic's size. Existing topics keep what they have.
- Questions: 30 easy + 10 medium + 5 hard.
- Visual: 10 easy + 5 medium + 3 hard slots, in 2–4 rounds of the fixed kinds (`KINDS` in `app/src/testMix.ts`) that fit, 6–9 slots each.

## How to add (one topic at a time)
Strictly one topic at a time, never several composed in memory: if the context ends, at most one topic is lost.
1. Read the topic: its points, people and works, existing questions and rounds (`scripts/topic.ts pull`).
2. Write the new questions and rounds, each with its `points`, into the topic's file on disk at once: `app/data/tests-new/<slug>.json` (git-ignored; format in the header of `scripts/tests-add.ts`).
3. Check it: `npx tsx scripts/tests-add.ts <topicId> <file> --dry`; fix, then run it without `--dry`.
4. `npm run db:check`, `npm run db:export`; tick the topic in the plan, then move to the next one.

## Writing rules
- Written in Russian, translated into English (`translation.md`).
- 4 options, exactly one correct; distractors are of the same type as the answer (a ruler among rulers, a year among nearby years) and plausible.
- The correct option's position varies across questions.
- Every question has `explain`: 1–2 sentences that add context, not just repeat the answer.
- Facts follow the topic's points; nothing contradicting them, no disputed claims stated as fact.
- No duplicate questions within a topic; one question checks one fact.
- Card texts are unique within a round. A `dates` slot label is a year (or year range); `wiki` maps cards/slots to English Wikipedia titles.
