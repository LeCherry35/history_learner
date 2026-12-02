/**
 * Ties the questions and visual slots of one topic to its points (`docs/tests.md` → Points).
 *   tests-points.ts <topicId> --show             numbered points, the questions and slots with their current points
 *   tests-points.ts <topicId> <file.json> [--dry]
 * File: { "q12": [1, 3], "m810": [2] } — every question and slot of the topic, 1–3 point numbers each.
 * The topic's points are replaced as a whole; nothing is written if anything is wrong.
 * Afterwards: `npm run db:check`, `npm run db:export`.
 */
import fs from 'node:fs';
import { defaultDbFile, openDb, SOURCE, transaction } from '../server/db.ts';
import { pointIds, topicPoints } from './points.ts';

const argv = process.argv.slice(2);
const dry = argv.includes('--dry');
const rest = argv.filter((a) => !a.startsWith('--'));
const topicId = rest[0];
const file = argv.includes('--show') ? '--show' : rest[1];
if (!topicId || !file) throw new Error('usage: tests-points.ts <topicId> --show | <topicId> <file.json> [--dry]');
const dbFile = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(dbFile)) throw new Error(`no database at ${dbFile}`);
const db = openDb(dbFile);
type Row = Record<string, any>;
const all = (sql: string, ...a: (string | number)[]) => db.prepare(sql).all(...a) as Row[];
if (!all("SELECT id FROM node WHERE id = ? AND level = 'topic'", topicId).length) throw new Error(`no topic ${topicId}`);

const src = SOURCE.content;
const points = topicPoints(db, topicId);
const questions = all(
  'SELECT q.id, q.level, q.answer, t.q, t.options FROM question q JOIN question_text t ON t.id = q.id AND t.lang = ? WHERE q.topic_id = ? ORDER BY q.pos',
  src,
  topicId,
);
const slots = all(
  `SELECT i.id, i.level, t.text, r.kind FROM match_item i JOIN match_round r ON r.id = i.round_id
   JOIN match_item_text t ON t.id = i.id AND t.lang = ? WHERE r.topic_id = ? AND i.slot_id IS NULL ORDER BY r.pos, i.pos`,
  src,
  topicId,
);

if (file === '--show') {
  const text = (id: string) => (all("SELECT * FROM node_text WHERE id = ? AND lang = 'ru'", id)[0] ?? all("SELECT * FROM node_text WHERE id = ? AND lang = 'en'", id)[0]);
  const tagged = (table: string, col: string, id: string) =>
    all(`SELECT point_id FROM ${table} WHERE ${col} = ?`, id).map((r) => points.indexOf(r.point_id) + 1).sort((a, b) => a - b);
  console.log(`# ${text(topicId).title}`);
  points.forEach((id, n) => {
    const t = text(id);
    console.log(`\n${n + 1}. ${t.title}`);
    for (const b of JSON.parse(t.bullets)) console.log(`   - ${b}`);
    const people = all(
      "SELECT COALESCE(r.name, e.name) n FROM node_person p JOIN person_text e ON e.id = p.person_id AND e.lang = 'en' LEFT JOIN person_text r ON r.id = p.person_id AND r.lang = 'ru' WHERE p.node_id = ? ORDER BY p.pos",
      id,
    );
    if (people.length) console.log(`   People: ${people.map((p) => p.n).join('; ')}`);
    const works = all(
      "SELECT COALESCE(r.title, e.title) n FROM node_work w JOIN work_text e ON e.id = w.work_id AND e.lang = 'en' LEFT JOIN work_text r ON r.id = w.work_id AND r.lang = 'ru' WHERE w.node_id = ? ORDER BY w.pos",
      id,
    );
    if (works.length) console.log(`   Works: ${works.map((w) => w.n).join('; ')}`);
  });
  console.log('\n## Questions');
  for (const q of questions) {
    const tags = tagged('question_point', 'question_id', q.id);
    console.log(`${q.id} ${q.level}: ${q.q} → ${JSON.parse(q.options)[q.answer]}${tags.length ? `  [${tags}]` : ''}`);
  }
  console.log('\n## Slots');
  for (const s of slots) {
    const cards = all("SELECT t.text FROM match_item i JOIN match_item_text t ON t.id = i.id AND t.lang = ? WHERE i.slot_id = ? ORDER BY i.pos", src, s.id).map((c) => c.text);
    const tags = tagged('match_item_point', 'item_id', s.id);
    console.log(`${s.id} ${s.kind}: ${s.text} → ${cards.join(' | ')}${tags.length ? `  [${tags}]` : ''}`);
  }
  process.exit(0);
}

const input = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
const errors: string[] = [];
const qIds = new Set(questions.map((q) => q.id as string));
const sIds = new Set(slots.map((s) => s.id as string));
const tags = new Map<string, string[]>();
for (const [id, nums] of Object.entries(input)) {
  if (!qIds.has(id) && !sIds.has(id)) errors.push(`${id}: not a question or slot of the topic`);
  else tags.set(id, pointIds(nums, points, id, errors));
}
const missing = [...qIds, ...sIds].filter((id) => !(id in input));
if (missing.length) errors.push(`no points for ${missing.join(', ')}`);

if (errors.length) {
  console.log(errors.join('\n'));
  console.log(`${errors.length} errors, nothing written`);
  process.exit(1);
}

// How many items each point gets: a point without any is worth a look.
const per = points.map((p) => [...tags.values()].filter((ps) => ps.includes(p)).length);
const report = `points 1–${points.length}: ${per.join(' ')}${per.includes(0) ? `; without items: ${per.flatMap((n, i) => (n ? [] : [i + 1])).join(', ')}` : ''}`;

if (dry) {
  console.log(`valid, not written: ${qIds.size} questions, ${sIds.size} slots`);
  console.log(report);
} else {
  transaction(db, () => {
    for (const id of qIds) db.prepare('DELETE FROM question_point WHERE question_id = ?').run(id);
    for (const id of sIds) db.prepare('DELETE FROM match_item_point WHERE item_id = ?').run(id);
    for (const [id, ps] of tags) {
      const st = qIds.has(id)
        ? db.prepare('INSERT INTO question_point VALUES (?, ?)')
        : db.prepare('INSERT INTO match_item_point VALUES (?, ?)');
      for (const p of ps) st.run(id, p);
    }
  });
  console.log(`written: ${qIds.size} questions, ${sIds.size} slots`);
  console.log(report);
}
