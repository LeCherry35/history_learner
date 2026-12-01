# Tests: levels and writing rules

File shape and mixing: `app.md` → Tests.

## Levels (per question, `level` field)
- **easy** — the core: main events, key rulers, capitals, famous works. What someone who read the topic once should know.
- **medium** — dates, causes and consequences, secondary figures, works and their authors, terms.
- **hard** — specific details, lesser figures, links to other topics, interpretation ("why", "what changed"); distractors are close.
- Visual (match) rounds have no level and are not filtered.

## Target size
- 10 easy + 10 medium + 10 hard questions per topic.
- 3–4 visual rounds, using the fixed kinds (`KINDS` in `app/src/testMix.ts`) where they fit.

## Writing rules
- Written in Russian, translated into English (`translation.md`).
- 4 options, exactly one correct; distractors are of the same type as the answer (a ruler among rulers, a year among nearby years) and plausible.
- The correct option's position varies across questions.
- Every question has `explain`: 1–2 sentences that add context, not just repeat the answer.
- Facts follow the topic's points in `programm/<era>/program.md`; nothing contradicting them, no disputed claims stated as fact.
- No duplicate questions within a topic; one question checks one fact.
- Card texts are unique within a round. A `dates` slot label is a year (or year range); `wiki` maps cards/slots to English Wikipedia titles.
