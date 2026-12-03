import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defaultDbFile, loadFacts, loadFilms, loadProgram, loadStructure, loadTest, nodeTitle, openDb, testTopics } from './db.ts';
import { exportDir, exportProgress, restoreDb } from './dump.ts';
import { indexProgram } from './parseProgram.ts';
import { applyStatus, normalize } from './rules.ts';
import { Store } from './store.ts';
import { loadScores, pointStats, recordAnswers, solvedItems } from './scores.ts';
import { LANGS, type Answer, type Lang, type Status } from '../src/types.ts';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbFile = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(dbFile)) {
  if (!fs.existsSync(path.join(exportDir, 'node.json'))) throw new Error(`no database at ${dbFile} and no export in ${exportDir}`);
  restoreDb(dbFile);
  console.log(`Database restored from ${exportDir}`);
}
const db = openDb(dbFile);
// Only the real database is exported; a copy opened through DB_FILE must not overwrite the files in git.
const exportUserData = () => {
  if (process.env.DB_FILE) return;
  try {
    exportProgress(db);
  } catch (e) {
    console.error('progress is saved, but its export failed:', e);
  }
};
const store = new Store(db, exportUserData);
const programIndex = () => indexProgram(loadStructure(db));
store.mutate((state) => normalize(state, programIndex()));
const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(express.json());

app.get('/api/program', (req, res) => {
  const lang = LANGS.includes(req.query.lang as Lang) ? (req.query.lang as Lang) : 'en';
  res.json(loadProgram(db, lang));
});

app.get('/api/films', (req, res) => {
  const lang = LANGS.includes(req.query.lang as Lang) ? (req.query.lang as Lang) : 'en';
  res.json(loadFilms(db, lang));
});

app.get('/api/progress', (_req, res) => {
  res.json(store.get());
});

/** Move a node: body { status: 'in_progress' | 'complete' | null, order?: number }. Returns full state. */
app.put('/api/progress/:id', (req, res) => {
  const status = req.body?.status as Status | null;
  if (status !== null && status !== 'in_progress' && status !== 'complete') {
    res.status(400).json({ error: 'invalid status' });
    return;
  }
  const order = typeof req.body?.order === 'number' ? req.body.order : undefined;
  const index = programIndex();
  res.json(store.mutate((state) => applyStatus(state, index, req.params.id, status, order)));
});

app.post('/api/progress/:id/notes', (req, res) => {
  const text = String(req.body?.text ?? '').trim();
  if (!text) {
    res.status(400).json({ error: 'empty note' });
    return;
  }
  const item = store.get().items[req.params.id];
  if (item?.status !== 'in_progress') {
    res.status(409).json({ error: 'notes can only be added while in progress' });
    return;
  }
  const now = new Date().toISOString();
  res.json(store.mutate(() => item.notes.push({ id: randomUUID(), text, createdAt: now, updatedAt: now })));
});

app.patch('/api/progress/:id/notes/:noteId', (req, res) => {
  const text = String(req.body?.text ?? '').trim();
  res.json(
    store.mutate((state) => {
      const note = state.items[req.params.id]?.notes.find((n) => n.id === req.params.noteId);
      if (note && text) {
        note.text = text;
        note.updatedAt = new Date().toISOString();
      }
    }),
  );
});

app.delete('/api/progress/:id/notes/:noteId', (req, res) => {
  res.json(
    store.mutate((state) => {
      const item = state.items[req.params.id];
      if (item) item.notes = item.notes.filter((n) => n.id !== req.params.noteId);
    }),
  );
});

/** Ids of topics that have a test. */
app.get('/api/tests', (_req, res) => {
  res.json(testTopics(db));
});

app.get('/api/tests/:id', (req, res) => {
  const test = loadTest(db, req.params.id);
  if (!test) {
    res.status(404).json({ error: 'no test' });
    return;
  }
  res.json(test);
});

/** Topic id → points. */
app.get('/api/scores', (_req, res) => {
  res.json(loadScores(db));
});

/** Point id → answers on its questions and cards. */
app.get('/api/points/stats', (_req, res) => {
  res.json(pointStats(db));
});

/** Ids of questions and match cards answered right. */
app.get('/api/answers/solved', (_req, res) => {
  res.json(solvedItems(db));
});

/** Body { answers: [{ id, correct }] }: question or match card ids. Returns the scores. */
app.post('/api/answers', (req, res) => {
  const answers = req.body?.answers as Answer[];
  if (!Array.isArray(answers) || !answers.every((a) => typeof a?.id === 'string' && typeof a?.correct === 'boolean')) {
    res.status(400).json({ error: 'invalid answers' });
    return;
  }
  const unknown = recordAnswers(db, answers);
  if (unknown.length) {
    res.status(400).json({ error: `unknown items: ${unknown.join(', ')}` });
    return;
  }
  exportUserData();
  res.json(loadScores(db));
});

const reportedIds = () => db.prepare('SELECT item_id FROM report ORDER BY item_id').all().map((r) => r.item_id as string);

/** Ids of questions and facts flagged as wrong. */
app.get('/api/reports', (_req, res) => {
  res.json(reportedIds());
});

/** Body { reported: boolean }: flags or unflags a question or fact. Returns the reported ids. */
app.put('/api/reports/:id', (req, res) => {
  const id = req.params.id;
  const reported = req.body?.reported;
  const known = db.prepare('SELECT 1 FROM question WHERE id = ? UNION SELECT 1 FROM fact WHERE id = ?').get(id, id);
  if (typeof reported !== 'boolean' || !known) {
    res.status(400).json({ error: 'invalid report' });
    return;
  }
  if (reported) db.prepare('INSERT OR IGNORE INTO report VALUES (?, ?)').run(id, new Date().toISOString());
  else db.prepare('DELETE FROM report WHERE item_id = ?').run(id);
  exportUserData();
  res.json(reportedIds());
});

/** A random fact of a topic that is in progress. */
app.get('/api/facts/random', (_req, res) => {
  const items = store.get().items;
  const pool = loadFacts(db).filter((fact) => items[fact.topicId]?.status === 'in_progress');
  if (!pool.length) {
    res.status(404).json({ error: 'no facts for in-progress topics' });
    return;
  }
  const fact = pool[Math.floor(Math.random() * pool.length)];
  res.json({ ...fact, title: Object.fromEntries(LANGS.map((l) => [l, nodeTitle(db, fact.topicId, l)])) });
});

// Serve the built client in production (`npm run build && npm start`).
const dist = path.join(appDir, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`Learner API on http://localhost:${PORT} (database: ${dbFile})`);
});
