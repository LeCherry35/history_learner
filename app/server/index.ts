import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { indexProgram, parseProgram } from './parseProgram.ts';
import { applyStatus, normalize } from './rules.ts';
import { Store } from './store.ts';
import type { Status } from '../src/types.ts';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const programDir = path.resolve(appDir, '..', 'programm');
const testsDir = path.resolve(appDir, '..', 'tests');
const factsDir = path.resolve(appDir, '..', 'facts');
const store = new Store(process.env.DATA_FILE ?? path.join(appDir, 'data', 'progress.json'));
store.mutate((state) => normalize(state, indexProgram(parseProgram(programDir))));
const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(express.json());

app.get('/api/program', (_req, res) => {
  res.json(parseProgram(programDir));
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
  const index = indexProgram(parseProgram(programDir));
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

/** Topic ids that have a test file `tests/<topicId>.json`. */
app.get('/api/tests', (_req, res) => {
  if (!fs.existsSync(testsDir)) {
    res.json([]);
    return;
  }
  const ids = (fs.readdirSync(testsDir, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\\/g, '/').replace(/\.json$/, ''));
  res.json(ids);
});

app.get('/api/tests/:id', (req, res) => {
  const file = path.resolve(testsDir, `${req.params.id}.json`);
  if (!file.startsWith(testsDir + path.sep) || !fs.existsSync(file)) {
    res.status(404).json({ error: 'no test' });
    return;
  }
  res.type('json').send(fs.readFileSync(file, 'utf8'));
});

/** A random fact from `facts/<topicId>.json` files of topics that are in progress. */
app.get('/api/facts/random', (_req, res) => {
  const items = store.get().items;
  const pool = (fs.existsSync(factsDir)
    ? (fs.readdirSync(factsDir, { recursive: true }) as string[])
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => {
          const { title, basic = [], advanced = [] } = JSON.parse(fs.readFileSync(path.join(factsDir, f), 'utf8'));
          const topicId = f.replace(/\\/g, '/').replace(/\.json$/, '');
          return [
            ...(basic as string[]).map((text) => ({ topicId, title, level: 'basic' as const, text })),
            ...(advanced as string[]).map((text) => ({ topicId, title, level: 'advanced' as const, text })),
          ];
        })
    : []
  ).filter((fact) => items[fact.topicId]?.status === 'in_progress');
  if (!pool.length) {
    res.status(404).json({ error: 'no facts for in-progress topics' });
    return;
  }
  res.json(pool[Math.floor(Math.random() * pool.length)]);
});

// Serve the built client in production (`npm run build && npm start`).
const dist = path.join(appDir, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`Learner API on http://localhost:${PORT} (program: ${programDir})`);
});
