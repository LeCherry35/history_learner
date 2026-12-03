/** The JSON export in `data/`: one file per table, one row per line, sorted by primary key. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { createDb, transaction } from './db.ts';

export const exportDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

/** Table → sort key. `meta` describes this database file, so it is not exported. */
const CONTENT: Record<string, string> = {
  node: 'id', node_text: 'id, lang', course_topic: 'topic_id',
  person: 'id', person_text: 'id, lang',
  work: 'id', work_text: 'id, lang', work_author: 'work_id, pos',
  node_person: 'node_id, pos', node_work: 'node_id, pos',
  wiki_link: 'qid, lang',
  question: 'id', question_text: 'id, lang',
  match_round: 'id', match_round_text: 'id, lang',
  match_item: 'id', match_item_text: 'id, lang',
  question_point: 'question_id, point_id', match_item_point: 'item_id, point_id',
  fact: 'id', fact_text: 'id, lang',
  film: 'id', film_text: 'id, lang', film_source: 'film_id, pos',
  film_node: 'film_id, node_id', film_person: 'film_id, person_id, role', film_work: 'film_id, work_id, relation',
  film_fact: 'film_id, fact_id', film_question: 'film_id, question_id', film_match_item: 'film_id, item_id',
};
const PROGRESS: Record<string, string> = { progress: 'node_id', note: 'id', answer: 'item_id, at', report: 'item_id' };

const dumpTable = (db: DatabaseSync, table: string, order: string) => {
  const rows = db.prepare(`SELECT * FROM ${table} ORDER BY ${order}`).all();
  return rows.length ? `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n` : '[]\n';
};

function writeFile(dir: string, table: string, text: string) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${table}.json`);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const dumpContent = (db: DatabaseSync) => Object.entries(CONTENT).map(([t, order]) => [t, dumpTable(db, t, order)] as const);
const hashOf = (dump: readonly (readonly [string, string])[]) =>
  createHash('sha256').update(dump.map(([t, s]) => `${t}\n${s}`).join('')).digest('hex');

const setHash = (db: DatabaseSync, hash: string) =>
  void db.prepare("INSERT INTO meta VALUES ('export', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(hash);

/** Whether the content differs from the last export or import. */
export const hasUnexported = (db: DatabaseSync) =>
  hashOf(dumpContent(db)) !== db.prepare("SELECT value FROM meta WHERE key = 'export'").get()?.value;

export function exportProgress(db: DatabaseSync, dir = exportDir) {
  for (const [t, order] of Object.entries(PROGRESS)) writeFile(dir, t, dumpTable(db, t, order));
}

export function exportAll(db: DatabaseSync, dir = exportDir) {
  // One transaction: every file shows the same moment, and the hash belongs to it.
  transaction(db, () => {
    const dump = dumpContent(db);
    for (const [t, text] of dump) writeFile(dir, t, text);
    exportProgress(db, dir);
    setHash(db, hashOf(dump));
  });
}

/** Replaces the content with the exported one; progress is replaced only when asked. */
export function importAll(db: DatabaseSync, dir: string, withProgress: boolean) {
  const tables = { ...CONTENT, ...(withProgress && PROGRESS) };
  // Read everything first: a missing or broken file must not leave an empty table.
  const data = Object.keys(tables).map((t) => [t, JSON.parse(fs.readFileSync(path.join(dir, `${t}.json`), 'utf8')) as Record<string, any>[]] as const);
  transaction(db, () => {
    db.exec('PRAGMA defer_foreign_keys = ON');
    for (const t of Object.keys(tables).reverse()) db.exec(`DELETE FROM ${t}`);
    for (const [t, rows] of data) {
      const columns = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name as string);
      const st = db.prepare(`INSERT INTO ${t} VALUES (${columns.map(() => '?').join(', ')})`);
      for (const r of rows) {
        const extra = Object.keys(r).find((k) => !columns.includes(k));
        if (extra) throw new Error(`${t}.json: unknown column ${extra}`);
        st.run(...columns.map((c) => r[c] ?? null));
      }
    }
    setHash(db, hashOf(dumpContent(db)));
  });
}

/** A new database from the export. It appears at `file` only when complete. */
export function restoreDb(file: string, dir = exportDir) {
  const tmp = `${file}.restore-${process.pid}`;
  const db = createDb(tmp);
  try {
    importAll(db, dir, true);
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } catch (e) {
    db.close();
    fs.rmSync(tmp, { force: true });
    throw e;
  }
  db.close();
  fs.renameSync(tmp, file);
}
