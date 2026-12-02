/**
 *   db.ts export              database → data/*.json
 *   db.ts import [--progress] data/*.json → database; progress only when asked. Stop the server first.
 *   db.ts check [text]        missing and outdated translations, conflicts; lists problems containing the text
 * DB_FILE and EXPORT_DIR replace the default paths.
 */
import fs from 'node:fs';
import { defaultDbFile, openDb, SOURCE, TEXT_COLUMNS } from '../server/db.ts';
import { exportAll, exportDir, hasUnexported, importAll, restoreDb } from '../server/dump.ts';
import { ruDate } from '../server/i18n.ts';
import { isKind } from '../src/testMix.ts';
import { COURSE_LEVELS, LANGS } from '../src/types.ts';

const [cmd, ...args] = process.argv.slice(2);
const file = process.env.DB_FILE ?? defaultDbFile;
const dir = process.env.EXPORT_DIR ?? exportDir;
const need = () => {
  if (!fs.existsSync(file)) throw new Error(`no database at ${file}`);
  return openDb(file);
};

if (cmd === 'export') {
  exportAll(need(), dir);
  console.log(`exported to ${dir}`);
} else if (cmd === 'import') {
  if (!fs.existsSync(file)) {
    restoreDb(file, dir);
  } else {
    const db = need();
    if (hasUnexported(db)) throw new Error('the database has changes that are not exported; run the export (and commit or discard it) first');
    importAll(db, dir, args.includes('--progress'));
  }
  console.log(`imported from ${dir}`);
} else if (cmd === 'check') {
  const db = need();
  const all = (sql: string, ...a: string[]) => db.prepare(sql).all(...a) as Record<string, any>[];
  const errors: string[] = [];
  const missing: string[] = [];
  // Rounds of a known kind take title and hint from the UI dictionary.
  const dictionary = new Set(all('SELECT id, kind FROM match_round').filter((r) => isKind(r.kind ?? undefined)).map((r) => r.id));
  const programTables = ['node_text', 'person_text', 'work_text'];
  for (const table of Object.keys(TEXT_COLUMNS)) {
    const src = programTables.includes(table) ? SOURCE.program : SOURCE.content;
    const entity = table.replace(/_text$/, '');
    for (const r of all(`SELECT id FROM ${entity} WHERE id NOT IN (SELECT id FROM ${table} WHERE lang = ?)`, src)) errors.push(`${entity} ${r.id}: no source text`);
    for (const lang of LANGS.filter((l) => l !== src)) {
      const rows = all(
        `SELECT s.*, t.id IS NOT NULL AS has, t.src_rev AS made_from, t.status AS tr_status FROM ${table} s LEFT JOIN ${table} t ON t.id = s.id AND t.lang = ? WHERE s.lang = ?`,
        lang,
        src,
      ).filter((r) => !dictionary.has(r.id));
      const ok = rows.filter((r) => r.has && r.made_from === r.rev);
      console.log(`${entity} ${lang}: ${ok.length} / ${rows.length}, checked ${ok.filter((r) => r.tr_status === 'checked').length}`);
      for (const r of rows) {
        const label = r[TEXT_COLUMNS[table][0]];
        if (!r.has) missing.push(`${entity} ${r.id}: ${label}`);
        else if (r.made_from !== r.rev) errors.push(`${entity} ${r.id}: outdated ${lang} (${label})`);
      }
    }
  }
  for (const kind of ['person', 'work', 'film']) {
    const [{ n, done }] = all(`SELECT count(*) n, sum(qid_checked) done FROM ${kind}`);
    console.log(`${kind} QID checked: ${done} / ${n}`);
  }
  for (const r of all('SELECT c.topic_id, c.level, n.level AS node FROM course_topic c JOIN node n ON n.id = c.topic_id')) {
    if (r.node !== 'topic') errors.push(`course ${r.topic_id}: not a topic`);
    if (!COURSE_LEVELS.includes(r.level)) errors.push(`course ${r.topic_id}: unknown level ${r.level}`);
  }
  for (const r of all('SELECT DISTINCT date FROM node_work WHERE date IS NOT NULL')) if (ruDate(r.date) === null) errors.push(`date "${r.date}"`);
  for (const r of all('SELECT t.*, q.answer FROM question_text t JOIN question q USING (id)')) {
    const options = JSON.parse(r.options);
    if (new Set(options).size !== options.length) errors.push(`question ${r.id} ${r.lang}: same options`);
    if (!options[r.answer]) errors.push(`question ${r.id} ${r.lang}: no option ${r.answer}`);
  }
  for (const r of all(`SELECT s.id, t.lang FROM question_text s JOIN question_text t ON t.id = s.id AND t.lang <> s.lang
    WHERE s.lang = '${SOURCE.content}' AND json_array_length(s.options) <> json_array_length(t.options)`)) errors.push(`question ${r.id} ${r.lang}: option count`);
  for (const r of all(`SELECT s.id, t.lang FROM node_text s JOIN node_text t ON t.id = s.id AND t.lang <> s.lang
    WHERE s.lang = '${SOURCE.program}' AND json_array_length(s.bullets) <> json_array_length(t.bullets)`)) errors.push(`node ${r.id} ${r.lang}: bullet count`);
  for (const r of all(`SELECT i.round_id, t.lang, t.text FROM match_item i JOIN match_item_text t USING (id)
    GROUP BY i.round_id, t.lang, i.slot_id IS NULL, t.text HAVING count(*) > 1`)) errors.push(`round ${r.round_id} ${r.lang}: "${r.text}" twice`);
  // The API sends a test's translations as source string → translation, so one string has one translation per test.
  for (const r of all(`SELECT r.topic_id, t.lang, s.text FROM match_item i JOIN match_round r ON r.id = i.round_id
    JOIN match_item_text s ON s.id = i.id AND s.lang = '${SOURCE.content}' JOIN match_item_text t ON t.id = i.id AND t.lang <> s.lang
    GROUP BY r.topic_id, t.lang, s.text HAVING count(DISTINCT t.text) > 1`)) errors.push(`test ${r.topic_id} ${r.lang}: "${r.text}" is translated differently`);
  for (const r of all('SELECT id FROM film WHERE id NOT IN (SELECT film_id FROM film_node WHERE main = 1)')) errors.push(`film ${r.id}: no main node`);
  for (const r of all('SELECT id FROM film WHERE id NOT IN (SELECT film_id FROM film_source)')) errors.push(`film ${r.id}: no source`);
  for (const r of all("SELECT id FROM film WHERE accuracy IS NOT NULL AND genre <> 'historical'")) errors.push(`film ${r.id}: accuracy is for historical films only`);
  for (const r of all("SELECT f.id, t.lang FROM film f JOIN film_text t USING (id) WHERE (f.accuracy IS NULL) <> (t.accuracy_note IS NULL) AND f.genre = 'historical'")) errors.push(`film ${r.id} ${r.lang}: accuracy and its note go together`);
  // Points of questions and slots: a point of the item's own topic; untagged items are counted, not errors.
  for (const r of all(`SELECT p.question_id AS id, p.point_id FROM question_point p JOIN question q ON q.id = p.question_id
    JOIN node n ON n.id = p.point_id WHERE n.parent_id <> q.topic_id OR n.level <> 'point'`)) errors.push(`question ${r.id}: ${r.point_id} is not a point of its topic`);
  for (const r of all(`SELECT p.item_id AS id, p.point_id FROM match_item_point p JOIN match_item i ON i.id = p.item_id
    JOIN match_round m ON m.id = i.round_id JOIN node n ON n.id = p.point_id WHERE n.parent_id <> m.topic_id OR n.level <> 'point'`)) errors.push(`slot ${r.id}: ${r.point_id} is not a point of its topic`);
  for (const r of all('SELECT item_id FROM match_item_point p JOIN match_item i ON i.id = p.item_id WHERE i.slot_id IS NOT NULL')) errors.push(`card ${r.item_id}: points go on its slot`);
  const [{ q, qt }] = all('SELECT count(DISTINCT question.id) q, count(DISTINCT p.question_id) qt FROM question LEFT JOIN question_point p ON p.question_id = question.id');
  const [{ s, st }] = all('SELECT count(DISTINCT i.id) s, count(DISTINCT p.item_id) st FROM match_item i LEFT JOIN match_item_point p ON p.item_id = i.id WHERE i.slot_id IS NULL');
  console.log(`questions with points: ${qt} / ${q}; slots with points: ${st} / ${s}`);
  for (const r of all('PRAGMA foreign_key_check')) errors.push(`${r.table}: broken link to ${r.parent}`);
  const only = args[0];
  if (only) missing.filter((m) => m.includes(only)).forEach((m) => console.log(`  missing ${m}`));
  errors.filter((e) => !only || e.includes(only)).forEach((e) => console.log(`ERROR ${e}`));
  console.log(`${errors.length} errors, ${missing.length} missing`);
  process.exitCode = errors.length ? 1 : 0;
} else {
  throw new Error('usage: db.ts export | import [--progress] | check [text]');
}
