// Shared between client and server.

/** era (#) → period (##) → topic (###) → point (bullet under a topic). */
export type Level = 'era' | 'period' | 'topic' | 'point';

export interface ProgramNode {
  id: string;
  title: string;
  level: Level;
  children: ProgramNode[];
  /** Detail lines: nested bullets of a point, or loose bullets of other nodes. */
  bullets: string[];
  /** Points only: from the `People:` nested bullet. */
  people?: Person[];
  /** Points only: from the `Works:` nested bullet. */
  works?: Work[];
}

export interface Person {
  name: string;
  type: string;
}

export interface Work {
  title: string;
  type: string;
  date?: string;
  author?: string;
}

/** A topic's self-check test, from `tests/<topicId>.json`. */
export interface TopicTest {
  title: string;
  questions: TestQuestion[];
  /** Optional drag-and-drop "connections" test. */
  match?: MatchSet;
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
  slots: { label: string; answers: string[] }[];
}

export type TestLevel = 'easy' | 'medium' | 'hard';

export const TEST_LEVELS: TestLevel[] = ['easy', 'medium', 'hard'];

export interface TestQuestion {
  level: TestLevel;
  q: string;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  explain?: string;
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

export interface RandomFact {
  topicId: string;
  title: string;
  level: 'basic' | 'advanced';
  text: string;
}
