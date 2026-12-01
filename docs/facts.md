# Facts

Short facts per topic, shown in the app's random fact popup. Written in Russian, translated into English (`translation.md`).

## Levels
Every topic has two levels of facts. The app currently shows both; the popup shows the level as an animated effect in its colour (`app.md` → Progress config, `factLevels`): basic green, advanced deep blue.

### 1. Basic (`basic`) — «Основы»
For someone who is just getting to know history.
- Key events, people, dates and outcomes: who, what, when, and why it mattered.
- Together they give the essence of the topic: what happened and how it changed things.
- Understandable without prior knowledge: every name, people and term is explained in place ("остготы — германское племя…", "майордом — управляющий двором…").
- Example: «В 476 году германский военачальник Одоакр низложил последнего императора Западной Римской империи. Эту дату принято считать концом Античности и началом Средних веков.»

### 2. Advanced (`advanced`) — «Глубже»
For someone who already knows the outline of the period.
- Curious details, telling episodes, quotes of contemporaries, mysteries and debates of historians, archaeological finds, long-term consequences, origins of words and traditions.
- May rely on the basic facts of the topic without re-explaining them.
- Example: «Теодорих, по рассказу Анонима Валезиана, был неграмотен и подписывал указы через золотую пластинку с прорезанным словом «LEGI».»

## Writing rules
- 20 basic + 20 advanced per topic.
- 1–3 short sentences, plain language.
- Accurate. Legends and single-source claims are marked: «по преданию», «по Прокопию», «историки спорят».
- Cover all points of the topic in the program (`programm/`), roughly evenly.
- No duplicates within or between levels; a level-2 fact must add something new.
- Use the same Russian spelling of names across a topic.

## Format (`facts/<topicId>.json`)
The path mirrors the topic id, like `tests/`.
```json
{ "title": "Варварские королевства Запада (476 – ок. 774)", "basic": ["…"], "advanced": ["…"] }
```
