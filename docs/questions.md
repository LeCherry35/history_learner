# Questions: types and criteria

This file covers how to compose a test: what a question should check, which question types there are, and which visual rounds fit a topic. Levels, target size, writing rules and the adding procedure are in `tests.md`; the data format is in `app.md` → Tests.

## What a question checks
- The aim is understanding of the topic, not recall of rare names. After answering, the user should know the topic better.
- A question follows the topic's points (`tests.md` → Points) and tests something that matters to the topic's story: an event, a cause, a result, a key person or work and why they matter.
- Levels follow `tests.md` → Question levels. Understanding types are used at every level. **Easy** uses only the best-known dates and names; **hard** may ask for exact dates and lesser-known people or works, but they must still matter to the topic.
- A detail is worth a question only if it explains something. "Who owned Canossa" is a detail; "why Henry IV went to Canossa" is the topic.
- A question is self-contained: tests mix topics, so name the period, ruler or region instead of "this reform" or "under him".
- One question checks one idea. A Comparison or Link may involve two facts, but asks about one connection between them.

## Text question types
Grouped from recall to understanding. A topic's set should mix several types.

### Recall
| Type | Pattern | Example |
|---|---|---|
| Who / what | Who did X? What was X called? | Who was crowned emperor in Rome in 800? / Кто был коронован императором в Риме в 800 году? |
| When | In which year / century did X happen? | When was the Treaty of Verdun signed? |
| Where | Where did X happen / what was the centre of X? | Which city was the capital of Kievan Rus'? |
| Term | What does term X mean? | What was a "fief"? |

### Understanding
| Type | Pattern | Example |
|---|---|---|
| Cause | Why did X happen? What was the main reason for X? | Why did the Carolingian Empire split after Louis the Pious? / Почему Генрих IV пошёл в Каноссу? |
| Consequence | What did X lead to? What was a long-term result of X? | What did the Treaty of Verdun lead to in the long run? / К чему привёл Верденский договор? |
| Change | What changed after X? How did Y differ before and after X? | How did the Concordat of Worms change the appointment of bishops? |
| Mechanism | How did X work? What made X possible? | What made the Viking raids possible over such distances? |
| Comparison | How did A differ from B? What did A and B share? | How did royal power in France differ from that in the Empire under the Staufers? |
| Significance | Why is X considered a turning point? Why did X matter? | Why is the Baptism of Rus' seen as a turning point? |
| Link | How was X connected with Y (another point or topic)? | How was trade with Byzantium connected with the rise of Kyiv? |
| Interpretation | What does this fact / quote / description show? | What does the Varangian Guard show about Byzantium's ties with Scandinavia? |
| True statement | Which statement about X is true? | Which statement about the Investiture Controversy is true? |
| Order | Which happened first / last? | Which came first: the Battle of Hastings or the First Crusade? |
| Odd one out | Which of these does not belong to X? | Which ruler was not a Carolingian? |

### By level
- **easy**: the core facts (main events, key rulers, capitals, famous works, the best-known dates); simple Cause, Consequence and Significance with an obvious answer.
- **medium**: dates, terms, secondary figures, works and their authors; Cause, Consequence, Change, Order, Odd one out.
- **hard**: exact dates, lesser-known people and works, links to other topics; Link, Interpretation, Comparison, Mechanism; close distractors (several real factors, one is the main one).
- Every level mixes recall and understanding: about a third or more of each level are Cause, Consequence, Change or Significance.
- A question is hard because it is exact, less known or has close distractors, not because it is a curiosity (see What to avoid).
- "Order" tests chronology rather than understanding.
- "True statement": the wrong options must be clearly false, not disputed.
- "Main reason" questions: the right option follows from the topic's points or is generally accepted, not one side of a debate.

## Options
- Count and the one correct option: `tests.md` → Writing rules.
- All options have the same form: four causes for a "why", four results for "what did it lead to", four people for "who".
- Distractors are real and plausible: a factor that mattered elsewhere, a neighbouring period, a common misconception. Not absurd or joke options.
- No cues: the correct option is not the longest or the most detailed; no "all of the above" / "none of the above"; avoid negatives ("which is NOT") except in "Odd one out".
- Match length and detail across all four options: in "why" and "true statement" questions the right one tends to be the longest and most hedged.
- Avoid absolute words ("always", "never") that give away a wrong option.

## Explain
- 1–2 sentences that add the "why" or the context, not a repeat of the answer.
- For an understanding question, name the link it rests on: "The split of 843 laid the borders of future France and Germany."
- At **hard**, if useful, say why the closest distractor is wrong.

## What to avoid
- modern and museum facts: replicas, finds, where an object is kept now, its museum name;
- isolated attributions: who painted / built / edited X, when X is not central to the topic;
- rare names without a role in the story: the first known icon painter, the mother of a minor figure;
- curiosities: graffiti, legends, burial places, unless they show something about the period;
- local details: which town a site was near;
- two unrelated facts in one question, or a question whose answer is in another question's text.

Such facts may stay as optional **hard** questions only if they tie to a point; better turn them into an understanding question ("what does the runic graffiti in Hagia Sophia show?" → "how were Scandinavia and Byzantium connected?").

## Visual rounds
The fixed kinds, their meaning and mixing: `app.md` → Tests. What to put in them:

| Kind | Slot → card | Fits when | Watch |
|---|---|---|---|
| `dates` | year → event | the topic has a chain of key dated events | label is a year or year range; events are short; levels by how well-known the date is |
| `kinship` | relation → person | a dynasty or family drives the story | relations relative to one well-known person |
| `creators` | author → work | culture topics, several authors with known works | works of the period only |
| `deeds` | person → what they did | several actors with distinct acts | a deed is short and names no person (that would give it away) |
| `dynasty` | dynasty → its rulers | several dynasties or a change of dynasty | several rulers per slot |
| `capitals` | state → capital | several states in the topic | the capital at the topic's time |

- Within a round, slots and cards are comparable: all years, all people, all works.
- Every slot has its level (`tests.md` → Visual rounds); spread the topic's slots by the baseline (`tests.md` → Target size) across its rounds. Card texts are unique within the round; `wiki` gives pictures.
- A round without a kind keeps its own title and is never mixed (e.g. «Кто из какого народа»). Use it for pairs that fit no kind, sparingly.
- Ideas for further kinds, not implemented (`notes.md` → visual rework): cause → consequence, battle → war, term → definition, work → style or art form, person → people or state, event → place.

## Instructions for agents
Writing tests for many topics with subagents (the order of work per topic: `tests.md` → How to add).
- One subagent writes one topic; up to 3 run in parallel.
- The subagent reads `tests.md`, this file, the header of `app/scripts/tests-add.ts` and an existing file in `app/data/tests-new/`; runs `npx tsx scripts/tests-add.ts <topicId> --show` (in `app/`; `<topicId>` is `<era folder>/<slug>`, e.g. `03_Middle_Ages/the-vikings`); writes the topic's JSON (with `points`, `wiki`, `levels` for old slots), without repeating existing questions. It saves the JSON as a draft in a temp folder outside the project, given by the main agent, and returns its path; it writes nothing to the project or the DB.
- The main agent takes each result as soon as it arrives: checks it by the Checklist below (facts, levels, share of understanding, options and the answer's position, duplicates, points), fixes it, copies it to `app/data/tests-new/<slug>.json`, runs `--dry`, then the real run, and ticks the topic in the plan. Only the main agent writes to the DB, one topic at a time.
- A freed slot gets the next topic. If the context ends, at most the topics in progress are lost.

## Checklist
- Does it test something that matters to the topic, not a curiosity?
- Is the level right by `tests.md` (how well-known and how exact the fact is, how close the distractors are)?
- Does each level have understanding questions too, not only dates and names?
- Is it self-contained, without relying on the topic's context?
- Is it tied to the right 1–3 points?
- Are the 4 options of the same form, plausible, of similar length, without cues, with exactly one right?
- Does `explain` add a "why"?
- Is it not a duplicate of another question in the topic?
