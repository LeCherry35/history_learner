/**
 *   reports.ts               lists the reported questions and facts with their source texts
 *   reports.ts --clear <id>  takes the flag off an item (after it is fixed)
 * DB_FILE replaces the default database (then nothing is exported).
 */
import fs from 'node:fs';
import { defaultDbFile, nodeTitle, openDb, SOURCE } from '../server/db.ts';
import { exportProgress } from '../server/dump.ts';

const file = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(file)) throw new Error(`no database at ${file}`);
const db = openDb(file);
const args = process.argv.slice(2);

if (args[0] === '--clear') {
  const id = args[1];
  if (!id) throw new Error('usage: reports.ts [--clear <id>]');
  const { changes } = db.prepare('DELETE FROM report WHERE item_id = ?').run(id);
  if (!changes) throw new Error(`${id} is not reported`);
  if (!process.env.DB_FILE) exportProgress(db);
  console.log(`cleared ${id}`);
} else {
  const lang = SOURCE.content;
  const reports = db.prepare('SELECT * FROM report ORDER BY at').all() as { item_id: string; at: string }[];
  if (!reports.length) console.log('no reports');
  for (const { item_id: id, at } of reports) {
    const q = db.prepare('SELECT q.topic_id, q.level, q.answer, t.q, t.options, t.explain FROM question q JOIN question_text t ON t.id = q.id AND t.lang = ? WHERE q.id = ?').get(lang, id);
    const f = db.prepare('SELECT f.topic_id, f.level, t.text FROM fact f JOIN fact_text t ON t.id = f.id AND t.lang = ? WHERE f.id = ?').get(lang, id);
    const row = (q ?? f) as Record<string, any> | undefined;
    console.log(`\n${id}  ${at.slice(0, 10)}  ${row ? `${row.topic_id} (${nodeTitle(db, row.topic_id, 'en') ?? '?'}), ${row.level}` : 'no longer exists'}`);
    if (q) {
      console.log(`  ${row!.q}`);
      (JSON.parse(row!.options) as string[]).forEach((o, i) => console.log(`  ${i === row!.answer ? '*' : '-'} ${o}`));
      if (row!.explain) console.log(`  ${row!.explain}`);
    } else if (f) {
      console.log(`  ${row!.text}`);
    }
  }
}
