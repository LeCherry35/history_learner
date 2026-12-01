import type { Messages } from './en';

const rules = new Intl.PluralRules('ru');
const plural = (n: number, one: string, few: string, many: string) => {
  const rule = rules.select(n);
  return `${n} ${rule === 'one' ? one : rule === 'few' ? few : many}`;
};

export const ru: Messages = {
  progressTitle: ({ pct, points, max }) => `Прогресс: ${pct.toFixed(1)}% (${points} из ${max} очков)`,
  tests: 'Тесты',
  dismiss: 'Скрыть',
  language: 'Язык',
  requestFailed: (detail) => `Ошибка запроса: ${detail}`,

  filter: 'Фильтр…',
  collapseAll: 'Свернуть всё',

  status: { in_progress: 'В процессе', complete: 'Завершено', none: 'Не начато' },
  dropOnBoard: 'Перетащите сюда темы или пункты',
  noteCount: (n) => plural(n, 'заметка', 'заметки', 'заметок'),

  close: 'Закрыть',
  start: 'Начать',
  toTopic: '↑ К теме',
  details: 'Подробности',
  points: 'Пункты',
  contents: 'Содержание',
  notes: 'Заметки',
  score: 'Очки',
  topicScore: 'Очки темы',
  notePlaceholder: 'Новая заметка… (Ctrl+Enter — сохранить)',
  addNote: 'Добавить заметку',
  notesLocked: {
    topic: 'Чтобы добавлять заметки, переведите тему в «В процессе».',
    point: 'Чтобы добавлять заметки, переведите пункт в «В процессе».',
  },
  save: 'Сохранить',
  cancel: 'Отмена',
  edit: 'Изменить',
  delete: 'Удалить',
  confirmDeleteNote: 'Удалить эту заметку?',

  people: 'Персоны',
  works: 'Произведения и памятники',
  inPoints: (n) => `Встречается в ${n} ${rules.select(n) === 'one' ? 'пункте' : 'пунктах'}`,
  wikiIn: { en: 'Статья Википедии на английском', ru: 'Статья Википедии на русском' },
  types: {
    ruler: 'правители', statesman: 'государственные деятели', military: 'военные', clergy: 'духовенство',
    'religious figure': 'религиозные деятели', philosopher: 'философы', scientist: 'учёные', writer: 'писатели',
    artist: 'художники', architect: 'архитекторы', composer: 'композиторы', explorer: 'путешественники',
    reformer: 'реформаторы', other: 'другое',
    architecture: 'архитектура', painting: 'живопись', sculpture: 'скульптура', mosaic: 'мозаика', artifact: 'артефакты',
    book: 'книги', poem: 'поэзия', drama: 'драма', music: 'музыка', film: 'кино', document: 'документы',
  },

  randomFact: 'Случайный факт',
  anotherFact: 'Ещё факт',

  level: { easy: 'Лёгкий', medium: 'Средний', hard: 'Сложный' },
  levels: 'Уровни',
  levelsHint: 'Сложность вопросов (у темы показано число лёгких/средних/сложных)',
  unsolvedOnly: 'Только ещё не отвеченные верно',
  unsolvedHint: 'Пропускать вопросы и карточки, на которые уже ответили верно',
  toSetup: '← Настройка',
  testOf: (n) => `Тест: ${plural(n, 'тема', 'темы', 'тем')}`,
  modeHint: 'Когда проверять ответы',
  mode: { end: 'Проверка в конце', instant: 'Сразу' },
  testTreeHint: 'Перетащите в тест темы, периоды или эпохи',
  testTopics: 'Темы теста',
  testTopicCounts: (levels, visual) => `${levels} вопр. · ${visual} визуальных`,
  remove: 'Убрать',
  dropTopics: 'Перетащите сюда темы',
  questions: 'Вопросы',
  visualRounds: 'Визуальные раунды',
  max: (n) => `макс. ${n}`,
  startSummary: (q, r) =>
    `${plural(q, 'вопрос', 'вопроса', 'вопросов')} · ${plural(r, 'визуальный раунд', 'визуальных раунда', 'визуальных раундов')}`,
  verdict: { correct: '✓ Верно', wrong: '✗ Неверно', unanswered: '— Нет ответа' },
  retry: 'Ещё раз',
  nextConnections: 'Далее: соединения →',
  rightSoFar: (right, of) => `Верно ${right} из ${of} · `,
  answered: (n, of) => `Отвечено ${n} / ${of}`,
  check: 'Проверить',

  back: '← Назад',
  connections: 'Соединения',
  results: 'Результаты',
  clickToReturn: 'Нажмите, чтобы вернуть',
  notChecked: 'не проверено',
  playAgain: 'Играть снова',
  dropHere: 'перетащите сюда',
  allPlaced: 'Все карточки размещены 🎉',
  placed: (n, of) => `Размещено ${n} / ${of}`,
  retryRound: 'Повторить раунд',
  nextRound: 'Следующий раунд →',
  toResults: 'Результаты 🏁',
  kinds: {
    dates: { title: 'Даты и события', hint: 'Соедините год и событие' },
    kinship: { title: 'Кто кому кем приходится', hint: 'Найдите, о ком идёт речь' },
    creators: { title: 'Кто что создал', hint: 'Соедините автора и его творение' },
    deeds: { title: 'Кто чем известен', hint: 'Соедините человека и то, чем он известен' },
    dynasty: { title: 'Кто из какой династии', hint: 'Перетащите правителей к их династии' },
    capitals: { title: 'Столицы', hint: 'Соедините государство и его столицу' },
  },
};
