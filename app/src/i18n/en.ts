type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

const rules = new Intl.PluralRules('en');
const plural = (n: number, forms: Forms) => `${n} ${forms[rules.select(n)] ?? forms.other}`;

export const en = {
  progressTitle: ({ pct, points, max }: { pct: number; points: number; max: number }) =>
    `Progress: ${pct.toFixed(1)}% (${points} of ${max} points)`,
  tests: 'Tests',
  dismiss: 'Dismiss',
  language: 'Language',
  requestFailed: (detail: string) => `Request failed: ${detail}`,

  filter: 'Filter…',
  collapseAll: 'Collapse all',

  status: { in_progress: 'In progress', complete: 'Complete', none: 'Not started' },
  dropOnBoard: 'Drop topics or points here',
  noteCount: (n: number) => plural(n, { one: 'note', other: 'notes' }),

  close: 'Close',
  start: 'Start',
  toTopic: '↑ Topic',
  details: 'Details',
  points: 'Points',
  contents: 'Contents',
  notes: 'Notes',
  score: 'Score',
  topicScore: 'Topic score',
  notePlaceholder: 'Add a note… (Ctrl+Enter to save)',
  addNote: 'Add note',
  notesLocked: { topic: 'Move this topic to In Progress to add notes.', point: 'Move this point to In Progress to add notes.' },
  save: 'Save',
  cancel: 'Cancel',
  edit: 'Edit',
  delete: 'Delete',
  confirmDeleteNote: 'Delete this note?',

  people: 'People',
  works: 'Works',
  inPoints: (n: number) => `In ${plural(n, { one: 'point', other: 'points' })}`,
  wikiIn: { en: 'Wikipedia article in English', ru: 'Wikipedia article in Russian' },
  /** Person and work types from the program. */
  types: {
    ruler: 'ruler', statesman: 'statesman', military: 'military', clergy: 'clergy', 'religious figure': 'religious figure',
    philosopher: 'philosopher', scientist: 'scientist', writer: 'writer', artist: 'artist', architect: 'architect',
    composer: 'composer', explorer: 'explorer', reformer: 'reformer', other: 'other',
    architecture: 'architecture', painting: 'painting', sculpture: 'sculpture', mosaic: 'mosaic', artifact: 'artifact',
    book: 'book', poem: 'poem', drama: 'drama', music: 'music', film: 'film', document: 'document',
  },

  randomFact: 'Random fact',
  anotherFact: 'Another fact',

  level: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  levels: 'Levels',
  levelsHint: 'Question difficulty (easy/medium/hard counts are shown per topic)',
  unsolvedOnly: 'Only not yet answered right',
  unsolvedHint: 'Skip questions and visual cards already answered right',
  toSetup: '← Setup',
  testOf: (n: number) => `Test: ${plural(n, { one: 'topic', other: 'topics' })}`,
  modeHint: 'When answers are checked',
  mode: { end: 'Check at end', instant: 'Instant' },
  testTreeHint: 'Drag topics, periods or eras to the test',
  testTopics: 'Test topics',
  testTopicCounts: (levels: string, visual: number) => `${levels} q · ${visual} visual`,
  remove: 'Remove',
  dropTopics: 'Drop topics here',
  questions: 'Questions',
  visualRounds: 'Visual rounds',
  max: (n: number) => `max ${n}`,
  startSummary: (q: number, r: number) =>
    `${plural(q, { one: 'question', other: 'questions' })} · ${plural(r, { one: 'visual round', other: 'visual rounds' })}`,
  verdict: { correct: '✓ Correct', wrong: '✗ Wrong', unanswered: '— Not answered' },
  retry: 'Retry',
  nextConnections: 'Next: Connections →',
  rightSoFar: (right: number, of: number) => `Right ${right} of ${of} · `,
  answered: (n: number, of: number) => `Answered ${n} / ${of}`,
  check: 'Check',

  back: '← Back',
  connections: 'Connections',
  results: 'Results',
  clickToReturn: 'Click to return',
  notChecked: 'not checked',
  playAgain: 'Play again',
  dropHere: 'drop here',
  allPlaced: 'All cards placed 🎉',
  placed: (n: number, of: number) => `Placed ${n} / ${of}`,
  retryRound: 'Retry round',
  nextRound: 'Next round →',
  toResults: 'Results 🏁',
  kinds: {
    dates: { title: 'Dates and events', hint: 'Match each year with its event' },
    kinship: { title: 'Who is related to whom', hint: 'Find the person described' },
    creators: { title: 'Who created what', hint: 'Match each author with their work' },
    deeds: { title: 'Who is known for what', hint: 'Match each person with what they are known for' },
    dynasty: { title: 'Which dynasty', hint: 'Drag the rulers to their dynasty' },
    capitals: { title: 'Capitals', hint: 'Match each state with its capital' },
  },
};

export type Messages = typeof en;
