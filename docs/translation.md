# Topic review and translation

One topic at a time, with `app/scripts/topic.ts` (answer format: the comment at its top). Run from the project root:

```
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts pull <topicId> <pull.json>
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts push <topicId> <pull.json> <answer.json> --dry
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts push <topicId> <pull.json> <answer.json>
```

## Steps
1. Pull, read the whole pull file.
2. Check the source for errors: dates, names, attributions, contradictions between facts, questions and the program. Fix with `src` only what you are sure is wrong; list doubts in the report instead. Keep the style; don't rewrite what is correct.
3. Translate: the program, people and works into Russian, tests and facts into English. When `src` changes a text, the translation must follow the corrected version.
4. Choose the QID of every person and work. Don't trust `auto`, `article` and `candidates`: compare dates, authorship and description. A disambiguation page, a person instead of a work, or a people instead of a book is wrong. No item, or not sure → `null`. Never write a QID from memory without seeing it in the pull or in a lookup (`call`, `resolveTitles`, `loadItems` from `app/scripts/wikidata.ts`).
5. Push with `--dry`, compare every printed `name => id, article, years` line, fix, then push. If it says a text changed since the pull (another topic checked a shared person), pull again, adjust and push again.
6. Report: corrected source texts (was → now, why), doubts, QIDs set to null, KEPT and SAME lines.

## Names
- Russian names are the usual readable ones, without Wikipedia's disambiguators: «Этельберт Кентский», not «Этельберт I (король Кента)». Keep what distinguishes namesakes.
- A name already `checked` in the database is canonical: use it in tests and facts too, and correct other spellings there.
- Use one spelling within a topic. English names are the ones in the program (Genseric, Raedwald), in tests and facts too.
- Agreed: Велизарий (not Велисарий), Хунерих (not Гунерих), Гуаррасар, Реккесвинт, Теоделинда, «Утешение философией»; Ираклий, Хосров I / II (Khosrow), Шахрбараз, Тервел, Муавия I, Маслама ибн Абд аль-Малик, Халид ибн аль-Валид, Амр ибн аль-Ас, Абд ар-Рахман аль-Гафики, Ипатий, Анфимий Тралльский, Роман Сладкопевец; восстание Ника (Nika riots), «История войн», Мосарабская хроника, Анналы королевства франков; битва при Пуатье = Battle of Tours; Yarmuk, al-Qadisiyyah, Pepin, Chlothar.

## Text rules
- English tests and facts contain no Cyrillic. One Russian string has one English translation within a test (options and cards too).
- Cards and slot labels of a round stay unique in both languages; the right answer keeps its position.
- `translate: false` rounds need no title and hint.
- Tests: `tests.md`, facts: `facts.md`.
