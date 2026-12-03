// Shared between client and server.

export type Lang = 'en' | 'ru';

export const LANGS: Lang[] = ['en', 'ru'];

/** A Wikipedia article; `lang` differs from the UI language when there is no article in it. */
export interface WikiLink {
  lang: Lang;
  url: string;
}

/** era (#) → period (##) → topic (###) → point (bullet under a topic). */
export type Level = 'era' | 'period' | 'topic' | 'point';

export type CourseLevel = 'basic';

export const COURSE_LEVELS: CourseLevel[] = ['basic'];

export interface ProgramNode {
  id: string;
  title: string;
  level: Level;
  /** Topics of the course and their points. */
  course?: CourseLevel;
  children: ProgramNode[];
  /** Detail lines: nested bullets of a point, or loose bullets of other nodes. */
  bullets: string[];
  /** Prose under the heading, paragraphs separated by an empty line. */
  intro?: string;
  /** Points only: from the `People:` nested bullet. */
  people?: Person[];
  /** Points only: from the `Works:` nested bullet. */
  works?: Work[];
  /** Film ids of the node and everything beneath it (`direct`), and through people and works only (`related`); best IMDb rating first. */
  films?: { direct: string[]; related: string[] };
}

export type FilmKind = 'film' | 'miniseries' | 'series';

export interface Film {
  id: string;
  kind: FilmKind;
  title: string;
  director: string;
  description: string;
  year: number;
  yearEnd?: number;
  imdbId?: string;
  imdbRating?: number;
  imdbVotes?: number;
  /** 1–5, historical films only. */
  accuracy?: number;
  accuracyNote?: string;
  link?: WikiLink;
}

export interface Author {
  /** Source name: the registry key, the same in every language. */
  key: string;
  name: string;
  link?: WikiLink;
}

export interface Person extends Author {
  type: string;
}

export interface Work {
  /** Source `title|author`, or `title`: the registry key, the same in every language. */
  key: string;
  title: string;
  type: string;
  date?: string;
  authors?: Author[];
  link?: WikiLink;
}

/** A topic's self-check test, from `tests/<topicId>.json`. */
export interface TopicTest {
  title: string;
  questions: TestQuestion[];
  /** Optional drag-and-drop "connections" test. */
  match?: MatchSet;
  /** Translations of the file's strings: language → source string → translation. */
  tr?: Partial<Record<Lang, Record<string, string>>>;
}

export interface MatchSet {
  rounds: MatchRound[];
  /** Card or slot text → English Wikipedia page title, for its picture. */
  wiki?: Record<string, string>;
}

export interface MatchRound {
  /** Rounds of the same kind from different topics merge into one round in a mixed test. */
  kind?: string;
  title: string;
  hint?: string;
  /** A box; its capacity is the number of answers. Cards are all answers of the round. */
  slots: {
    label: string;
    level: TestLevel;
    answers: string[];
    /** Card ids, parallel to `answers`. */
    ids: string[];
    /** Point ids of the topic the slot tests; its cards take them too. */
    points?: string[];
  }[];
  /** Noise cards from other topics: they fit no slot, have no ids and are never sent. */
  decoys?: string[];
  tr?: TopicTest['tr'];
}

export type TestLevel = 'easy' | 'medium' | 'hard';

export const TEST_LEVELS: TestLevel[] = ['easy', 'medium', 'hard'];

export interface TestQuestion {
  id: string;
  level: TestLevel;
  q: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  explain?: string;
  /** Point ids of the topic the question tests. */
  points?: string[];
}

export type Status ='in_progress' | 'complete';

export interface Note {
  id: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItemProgress {
  status?: Status;
  /** Position of a topic group on the board (topics only). */
  order: number;
  startedAt?: string;
  completedAt?: string;
  notes: Note[];
}

export interface ProgressState {
  items: Record<string, ItemProgress>;
}

/** An answer to a question or a match card (by id). */
export interface Answer {
  id: string;
  correct: boolean;
}

/** Topic id → points. */
export type Scores = Record<string, number>;

/** Answers on the items (questions and cards) tied to a point. */
export interface PointStat {
  /** Items tied to the point. */
  total: number;
  /** Items answered right. */
  solved: number;
  /** Answer points; an item of k points gives each 1/k of its points. */
  score: number;
}

/** Point id → its stats; points without tied items are absent. */
export type PointStats = Record<string, PointStat>;

export interface RandomFact {
  id: string;
  topicId: string;
  level: 'basic' | 'advanced';
  text: string;
  tr: Partial<Record<Lang, string>>;
  title: Partial<Record<Lang, string>>;
}
