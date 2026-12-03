import type { Answer, Film, Lang, PointStats, ProgramNode, ProgressState, RandomFact, Scores, Status, TopicTest } from './types';

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status}`);
  return res.json() as Promise<T>;
}

const itemUrl = (id: string) => `/api/progress/${encodeURIComponent(id)}`;

export const api = {
  program: (lang: Lang) => request<ProgramNode[]>('GET', `/api/program?lang=${lang}`),
  films: (lang: Lang) => request<Film[]>('GET', `/api/films?lang=${lang}`),
  progress: () => request<ProgressState>('GET', '/api/progress'),
  move: (id: string, status: Status | null, order?: number) =>
    request<ProgressState>('PUT', itemUrl(id), { status, order }),
  addNote: (id: string, text: string) =>
    request<ProgressState>('POST', `${itemUrl(id)}/notes`, { text }),
  editNote: (id: string, noteId: string, text: string) =>
    request<ProgressState>('PATCH', `${itemUrl(id)}/notes/${noteId}`, { text }),
  deleteNote: (id: string, noteId: string) =>
    request<ProgressState>('DELETE', `${itemUrl(id)}/notes/${noteId}`),
  tests: () => request<string[]>('GET', '/api/tests'),
  randomFact: () => request<RandomFact>('GET', '/api/facts/random'),
  test: (topicId: string) => request<TopicTest>('GET', `/api/tests/${encodeURIComponent(topicId)}`),
  scores: () => request<Scores>('GET', '/api/scores'),
  pointStats: () => request<PointStats>('GET', '/api/points/stats'),
  solved: () => request<string[]>('GET', '/api/answers/solved'),
  answer: (answers: Answer[]) => request<Scores>('POST', '/api/answers', { answers }),
  reports: () => request<string[]>('GET', '/api/reports'),
  report: (id: string, reported: boolean) =>
    request<string[]>('PUT', `/api/reports/${encodeURIComponent(id)}`, { reported }),
};

/** MIME type used for drag & drop payloads (the node id). */
export const DRAG_TYPE = 'application/x-learner-id';
