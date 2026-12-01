# Topic review and translation

One topic at a time, with `app/scripts/topic.ts` (answer format: the comment at its top). Run from the project root:

```
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts pull <topicId> <pull.json>
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts push <topicId> <pull.json> <answer.json> --dry
node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs app/scripts/topic.ts push <topicId> <pull.json> <answer.json>
```

`push … --partial` writes only the items in the answer: for corrections in a topic that is already checked.

## Steps
1. Pull, read the whole pull file.
2. Check the source for errors: dates, names, attributions, contradictions between facts, questions and the program. Don't add new claims (etymologies, numbers, dates) you have not looked up; soften or narrow the text instead. Fix with `src` only what you are sure is wrong; list doubts in the report instead. Keep the style; don't rewrite what is correct.
3. Translate: the program, people and works into Russian, tests and facts into English. When `src` changes a text, the translation must follow the corrected version: reread each corrected text next to its translation before the push.
4. Choose the QID of every person and work. Don't trust `auto`, `article` and `candidates`: compare dates, authorship and description. A disambiguation page, a person instead of a work, or a people instead of a book is wrong. No item, or not sure → `null`. Never write a QID from memory without seeing it in the pull or in a lookup (`call`, `resolveTitles`, `loadItems` from `app/scripts/wikidata.ts`).
5. Push with `--dry`, compare every printed `name => id, article, years` line, fix, then push. If it says a text changed since the pull (another topic checked a shared person), pull again, adjust and push again.
6. Report: corrected source texts (was → now, why), doubts, QIDs set to null, KEPT and SAME lines.

## Rules for an agent given one topic
- Other agents work on other topics against the same database. Read this file, the comment at the top of `app/scripts/topic.ts`, `tests.md` and `facts.md` first.
- Put all work files in the scratchpad directory named in the task, with the topic number in the name (`pull-1.5.json`). Read the pull file with Read (`allow_large: true`).
- Lookup scripts are `.mts` files there that import `app/scripts/wikidata.ts` through `pathToFileURL`; run them from the project root with `node --no-warnings --import ./app/node_modules/tsx/dist/loader.mjs <file>`. Keep lookups small; Wikidata is slow.
- Files only through Read, Glob, Grep, Write, Edit; never `cat`, `head`, `tail`, `wc`, `ls`, `find`, `grep` in a shell. Bash only for the node commands here; no glob patterns, variables, `$(...)`, `~` or `cd`.
- Write to the database only through `topic.ts push` and only for your topic. Don't edit project files, run `db:*` or git, or start or stop the app. If `topic.ts` misbehaves, stop and report.
- Network: only the Wikipedia/Wikidata API through `wikidata.ts`, without personal or project details. Don't spawn agents.
- Every item of the topic is done; the work ends with a successful non-dry push. A topic may have no test or no facts: then do what it has.
- Mark in tests what the facts call tradition, single-source or disputed.

## Names
- Russian names are the usual readable ones, without Wikipedia's disambiguators: «Этельберт Кентский», not «Этельберт I (король Кента)». Keep what distinguishes namesakes.
- A name already `checked` in the database is canonical: use it in tests and facts too, and correct other spellings there.
- Use one spelling within a topic. English names are the ones in the program (Genseric, Raedwald), in tests and facts too.
- Agreed: Велизарий (not Велисарий), Хунерих (not Гунерих), Гуаррасар, Реккесвинт, Теоделинда, «Утешение философией»; Ираклий, Хосров I / II (Khosrow), Шахрбараз, Тервел, Муавия I, Маслама ибн Абд аль-Малик, Халид ибн аль-Валид, Амр ибн аль-Ас, Абд ар-Рахман аль-Гафики, Ипатий, Анфимий Тралльский, Роман Сладкопевец; восстание Ника (Nika riots), «История войн», Мосарабская хроника, Анналы королевства франков; битва при Пуатье = Battle of Tours; Мухаммад, Абу Бакр, Аиша, Хадиджа, Абу Суфьян, Зейд ибн Сабит, Аль-Балазури (Al-Baladhuri), Ат-Табари (Al-Tabari), курайшиты (Quraysh), Джибрил, Кодекс Усмана (Uthmanic codex), хариджиты (Kharijites), Йездегерд, Борзуя, Гондишапур, Таки-Кисра (Taq Kasra), Так-е Бостан; Qur'an, Kaaba, Hijra, Shia, Sasanian, Muawiya; Кутейба, аль-Хаджжадж (Hajjaj), Абд аль-Малик, Зейнаб, Абд ар-Рахман I, Карл Великий (Charlemagne), Григорий Великий (Gregory the Great), Феодор Тарсский, Колумбан, Колумба, Катберт, Адомнан, Киаран, Бригитта; Евангелие из Линдисфарна, Книга из Дарроу, Келлская книга, Рутвеллский крест, Санкт-Галлен; Бо Цзюйи (Bai Juyi), Цзяньчжэнь (Jianzhen), Сюаньцзан, Тай-цзун, Сюань-цзун, Ян Гуйфэй, У Цзэтянь, «Песнь о бесконечной тоске»; Силла declines (Силлы), Ким Юсин, Принц Сётоку; macrons in English Japanese names (Tōdai-ji); Каннаудж, Шантидева, Шанкара, Чалукьи, Раштракуты, Палы, Пратихары, Андаль, Наммальвар; Харун ар-Рашид, Аль-Мамун, Аль-Мутаваккиль, Ахмад ибн Ханбаль, Ар-Рази, Аль-Фергани, Зубайда; Альманзор, Абулькасис, Мадинат аз-Захра, Соборная мечеть Кордовы, Конвивенсия; Карл Лысый, Людовик Благочестивый, Нитхард, Алкуин, Ахен (Ахенский), псалтырь, Roncevaux; Данелаг (Danelaw, not Денло), Эдингтон, Кнуд (Cnut), Этельфледа, Эльфрик, Ассер, «Сон о Распятии», Ингольв, Лейф Эрикссон, Олег Вещий (Oleg of Novgorod), Рюрик, Василий II Болгаробойца, Харальд Синезубый, Повесть временных лет (Primary Chronicle), Киев = Kiev, Русь = Rus'; Салах ад-Дин (Саладин) = Saladin, Аль-Хаким, Аль-Муизз, Джаухар; Адельгейда (Adelaide), Феофано (Theophanu), Матильда, Хросвита Гандерсгеймская, Видукинд Корвейский, Титмар (Thietmar), Лиутпранд, Герберт Орильякский, Бульчу, Лехел, Райхенау, Верденский договор (Treaty of Verdun), «Привилегия Оттона» (Privilege of Otto; program: Diploma Ottonianum); битва на Лехфельде or на реке Лех = Battle of Lechfeld; Дубравка (Dobrawa), Борживой, Вацлав (Wenceslaus), Болеслав Храбрый (Bolesław the Brave), Мешко, Иштван (Stephen), Имре (Emeric), Адальберт, Коппань, Пржемысловичи (Přemyslids), Славниковичи (Slavníkids), Гнезно, Галл Аноним (Gallus Anonymus); Ань Лушань, Ши Сымин, Чжу Вэнь, Хуан Чао, Бо Цзюйи, Эннин, Фэн Дао, Чжао Куанъинь, У-цзун, Сянь-цзун, Гао-цзун (hyphen), цзедуши (jiedushi), храмы Наньчань и Фогуан; Сэй-Сёнагон (Sei Shōnagon), Мурасаки Сикибу, Идзуми Сикибу, Тоба Содзё, Камму (Kanmu), Хэйан-кё, Данноура (Dan-no-ura), Гэмпэй (Genpei), «Кокин вакасю», «Дневник путешествия из Тосы» (Tosa Nikki), «Тёдзю-дзимбуцу-гига», Зал Феникса (Phoenix Hall), Чистая земля (Pure Land), нэмбуцу (nembutsu); Топильцин Кецалькоатль, Какупакаль, Хунак Кеель, Хасав Чан Кавиль, Леди Шесть Небо (Lady Six Sky), Как Тилив Чан Йопаат, Чичен-Ица, чак-мооль (chac mool), Сейбаль (Seibal), Киригуа, Копан, Кукулькан; Абдаллах ибн Ясин (Abdullah ibn Yasin), Абу Бакр ибн Умар, Аль-Бакри, Аль-Фазари, Кайя Маган Сиссе, Тунка Манин, Кумби-Сале (Koumbi Saleh), Аудагост (Aoudaghost), Сиджильмаса, Вагаду, сонинке, сосо (Sosso), Сундиата Кейта, Сумангуру, Альморавиды; Yarmuk, al-Qadisiyyah, Pepin, Chlothar.

## Text rules
- English tests and facts contain no Cyrillic. One Russian string has one English translation within a test (options and cards too).
- Cards and slot labels of a round stay unique in both languages; the right answer keeps its position.
- English quotation marks are “ ” (apostrophes stay straight), titles of works go without them; Russian ones are « ».
- English is British (centre, colour, recognized with z).
- `translate: false` rounds need no title and hint.
- Tests: `tests.md`, facts: `facts.md`.
