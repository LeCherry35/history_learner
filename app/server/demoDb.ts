import fs from 'node:fs';
import path from 'node:path';
import { defaultDbFile, loadStructure, openDb, transaction } from './db.ts';
import type { ProgramNode } from '../src/types.ts';

export const demoDbFile = path.join(path.dirname(defaultDbFile), 'demo.db');

/** Scores given to the demo topics: the whole colour scale of the tree. */
const SCORES = [-20, -5, 0, 3, 6, 10, 20, 35, 50, 65, 80, 100, 150, 200, 250, 300, 400, 500, 700, 1000];

const topics = (nodes: ProgramNode[]): string[] => nodes.flatMap((n) => (n.level === 'topic' ? [n.id] : topics(n.children)));

/** A copy of the real database plus one answer `demo-N` per topic without answers. The real database is only read. */
export function buildDemoDb() {
  for (const f of [demoDbFile, `${demoDbFile}-wal`, `${demoDbFile}-shm`]) fs.rmSync(f, { force: true });
  const real = openDb(defaultDbFile);
  real.prepare('VACUUM INTO ?').run(demoDbFile);
  real.close();
  const db = openDb(demoDbFile);
  transaction(db, () => {
    const answered = new Set(db.prepare('SELECT DISTINCT topic_id FROM answer').all().map((r) => r.topic_id as string));
    const free = topics(loadStructure(db)).filter((id) => !answered.has(id));
    const insert = db.prepare('INSERT INTO answer VALUES (?, ?, ?, ?, ?)');
    const at = new Date().toISOString();
    SCORES.forEach((points, i) => insert.run(`demo-${i}`, at, free[i], points > 0 ? 1 : 0, points));
  });
  db.close();
}
