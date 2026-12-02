/**
 * Adds new questions and visual rounds to one topic (Russian, as `draft`; English comes later, `translation.md`).
 *   tests-add.ts <topicId> --show             the topic and its current test, to read before writing
 *   tests-add.ts <topicId> <file.json> [--dry]
 * File:
 *   {
 *     "questions": [{ "level": "easy", "q": "…", "options": ["…", "…", "…", "…"], "answer": 0, "explain": "…", "points": [2] }],
 *     "rounds": [{ "kind": "dates", "slots": [{ "level": "easy", "label": "1066", "answers": ["…"], "points": [1, 3] }] }],
 *     "wiki": { "card or slot text": "English Wikipedia title" },
 *     "levels": { "<existing slot id>": "easy" }
 *   }
 * `points`: 1–3 numbers of the topic's points (`--show` numbers them; `tests.md` → Points). Every section is optional. Everything is checked first; nothing is written if anything is wrong.
 * Rules: `docs/tests.md`. Afterwards: `npm run db:check`, `npm run db:export`.
 */
import fs from 'node:fs';
import { defaultDbFile, openDb, SOURCE, transaction } from '../server/db.ts';
import { isKind } from '../src/testMix.ts';
import { TEST_LEVELS, type TestLevel } from '../src/types.ts';
import { ru } from '../src/i18n/ru.ts';
import { pointIds, topicPoints } from './points.ts';

interface Slot { level: TestLevel; label: string; answers: string[]; points: number[] }
interface Input {
  questions?: { level: TestLevel; q: string; options: string[]; answer: number; explain: string; points: number[] }[];
  rounds?: { kind: string; slots: Slot[] }[];
  wiki?: Record<string, string>;
  levels?: Record<string, TestLevel>;
}

const argv = process.argv.slice(2);
const dry = argv.includes('--dry');
const rest = argv.filter((a) => !a.startsWith('--'));
const topicId = rest[0];
const file = argv.includes('--show') ? '--show' : rest[1];
if (!topicId || !file) throw new Error('usage: tests-add.ts <topicId> --show | <topicId> <file.json> [--dry]');
const dbFile = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(dbFile)) throw new Error(`no database at ${dbFile}`);
const db = openDb(dbFile);
type Row = Record<string, any>;
const all = (sql: string, ...a: (string | number)[]) => db.prepare(sql).all(...a) as Row[];
if (!all("SELECT id FROM node WHERE id = ? AND level = 'topic'", topicId).length) throw new Error(`no topic ${topicId}`);

if (file === '--show') {
  // What to read before writing: the topic's points, people and works, and its current test.
  const text = (table: string, id: string, lang: string) => all(`SELECT * FROM ${table} WHERE id = ? AND lang = ?`, id, lang)[0];
  const nodes = all('SELECT id FROM node WHERE id = ? OR parent_id = ? ORDER BY parent_id IS NOT NULL, pos', topicId, topicId);
  for (const [n, { id }] of nodes.entries()) {
    const t = text('node_text', id, 'ru') ?? text('node_text', id, 'en');
    console.log(`\n## ${n ? `${n}. ` : ''}${t.title}${t.intro ? `\n${t.intro}` : ''}`);
    for (const b of JSON.parse(t.bullets)) console.log(`- ${b}`);
    const people = all(
      "SELECT COALESCE(r.name, e.name) n, p.type FROM node_person p JOIN person_text e ON e.id = p.person_id AND e.lang = 'en' LEFT JOIN person_text r ON r.id = p.person_id AND r.lang = 'ru' WHERE p.node_id = ? ORDER BY p.pos",
      id,
    );
    if (people.length) console.log(`People: ${people.map((p) => `${p.n} (${p.type})`).join('; ')}`);
    const works = all(
      "SELECT COALESCE(r.title, e.title) n, w.date FROM node_work w JOIN work_text e ON e.id = w.work_id AND e.lang = 'en' LEFT JOIN work_text r ON r.id = w.work_id AND r.lang = 'ru' WHERE w.node_id = ? ORDER BY w.pos",
      id,
    );
    if (works.length) console.log(`Works: ${works.map((w) => `${w.n}${w.date ? ` (${w.date})` : ''}`).join('; ')}`);
  }
  console.log('\n## Questions');
  for (const q of all('SELECT q.id, q.level, q.answer, t.q, t.options FROM question q JOIN question_text t ON t.id = q.id AND t.lang = ? WHERE q.topic_id = ? ORDER BY q.level, q.pos', SOURCE.content, topicId)) {
    console.log(`${q.id} ${q.level}: ${q.q} → ${JSON.parse(q.options)[q.answer]}`);
  }
  console.log('\n## Rounds');
  for (const r of all('SELECT id, kind FROM match_round WHERE topic_id = ? ORDER BY pos', topicId)) {
    console.log(`${r.id} ${r.kind ?? text('match_round_text', r.id, SOURCE.content).title}`);
    for (const s of all('SELECT id, level FROM match_item WHERE round_id = ? AND slot_id IS NULL ORDER BY pos', r.id)) {
      const cards = all('SELECT id FROM match_item WHERE slot_id = ? ORDER BY pos', s.id).map((c) => text('match_item_text', c.id, SOURCE.content).text);
      console.log(`  ${s.id} ${s.level}: ${text('match_item_text', s.id, SOURCE.content).text} → ${cards.join(' | ')}`);
    }
  }
  process.exit(0);
}

const input = JSON.parse(fs.readFileSync(file, 'utf8')) as Input;
const src = SOURCE.content;
const errors: string[] = [];
const isLevel = (l: unknown): l is TestLevel => TEST_LEVELS.includes(l as TestLevel);
const blank = (s: unknown) => typeof s !== 'string' || !s.trim();

for (const k of Object.keys(input)) if (!['questions', 'rounds', 'wiki', 'levels'].includes(k)) errors.push(`unknown section ${k}`);

const points = topicPoints(db, topicId);
const qPoints: string[][] = [];
const sPoints: string[][][] = [];

// Questions
const known = new Set(
  all('SELECT t.q FROM question q JOIN question_text t ON t.id = q.id AND t.lang = ? WHERE q.topic_id = ?', src, topicId).map((r) => r.q.trim()),
);
const questions = input.questions ?? [];
questions.forEach((q, n) => {
  const at = `question ${n + 1}`;
  if (!isLevel(q.level)) errors.push(`${at}: level "${q.level}"`);
  if (blank(q.q)) errors.push(`${at}: no q`);
  if (blank(q.explain)) errors.push(`${at}: no explain`);
  if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some(blank)) errors.push(`${at}: options must be 4 strings`);
  else if (new Set(q.options.map((o) => o.trim())).size !== 4) errors.push(`${at}: same options`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) errors.push(`${at}: answer must be 0–3`);
  if (known.has(q.q?.trim())) errors.push(`${at}: the topic already has "${q.q}"`);
  known.add(q.q?.trim());
  qPoints.push(pointIds(q.points, points, at, errors));
});

// Rounds
const rounds = input.rounds ?? [];
rounds.forEach((r, n) => {
  const at = `round ${n + 1}`;
  if (!isKind(r.kind)) errors.push(`${at}: kind "${r.kind}"`);
  if (!Array.isArray(r.slots) || !r.slots.length) errors.push(`${at}: no slots`);
  const seen = new Set<string>();
  sPoints.push([]);
  for (const [k, s] of (r.slots ?? []).entries()) {
    const where = `${at} slot ${k + 1}`;
    sPoints[n].push(pointIds(s.points, points, where, errors));
    if (!isLevel(s.level)) errors.push(`${where}: level "${s.level}"`);
    if (blank(s.label)) errors.push(`${where}: no label`);
    if (r.kind === 'dates' && !/^(ок\. )?\d{1,4}( ?(–|-) ?\d{1,4})?( до н\. э\.)?$/.test(s.label)) errors.push(`${where}: "${s.label}" is not a year`);
    if (!Array.isArray(s.answers) || !s.answers.length || s.answers.some(blank)) errors.push(`${where}: answers must be strings`);
    for (const x of [s.label, ...(s.answers ?? [])]) {
      if (seen.has(x)) errors.push(`${where}: "${x}" twice in the round`);
      seen.add(x);
    }
  }
});
for (const [text, title] of Object.entries(input.wiki ?? {})) {
  if (blank(title)) errors.push(`wiki "${text}": no title`);
  if (!rounds.some((r) => r.slots.some((s) => s.label === text || s.answers.includes(text)))) errors.push(`wiki "${text}": no such new card or slot`);
}

// Levels of existing slots
const slotIds = new Set(
  all('SELECT i.id FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE r.topic_id = ? AND i.slot_id IS NULL', topicId).map((r) => r.id),
);
for (const [id, l] of Object.entries(input.levels ?? {})) {
  if (!slotIds.has(id)) errors.push(`levels ${id}: not a slot of the topic`);
  if (!isLevel(l)) errors.push(`levels ${id}: level "${l}"`);
}

if (errors.length) {
  console.log(errors.join('\n'));
  console.log(`${errors.length} errors, nothing written`);
  process.exit(1);
}

const nextId = (table: string, prefix: string) => {
  let n = Math.max(0, ...all(`SELECT id FROM ${table}`).map((r) => Number(String(r.id).slice(prefix.length)) || 0));
  return () => `${prefix}${++n}`;
};
const nextPos = (table: string) => (all(`SELECT MAX(pos) p FROM ${table} WHERE topic_id = ?`, topicId)[0].p ?? -1) + 1;

const summary = () => {
  const counts = all('SELECT level, COUNT(*) n FROM question WHERE topic_id = ? GROUP BY level', topicId);
  const n = (l: string) => counts.find((c) => c.level === l)?.n ?? 0;
  const slots = all(
    'SELECT i.level, COUNT(*) n FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE r.topic_id = ? AND i.slot_id IS NULL GROUP BY i.level',
    topicId,
  );
  const rCount = all('SELECT COUNT(*) n FROM match_round WHERE topic_id = ?', topicId)[0].n;
  return `questions ${TEST_LEVELS.map(n).join('/')}, rounds ${rCount}, slots ${slots.map((s) => `${s.level} ${s.n}`).join(', ')}`;
};

if (dry) {
  console.log(`valid, not written: +${questions.length} questions, +${rounds.length} rounds, ${Object.keys(input.levels ?? {}).length} slot levels`);
  console.log(`now: ${summary()}`);
} else {
  transaction(db, () => {
    const qid = nextId('question', 'q');
    let qPos = nextPos('question');
    for (const [n, q] of questions.entries()) {
      const id = qid();
      db.prepare('INSERT INTO question VALUES (?, ?, ?, ?, ?)').run(id, topicId, qPos++, q.level, q.answer);
      db.prepare("INSERT INTO question_text (id, lang, q, options, explain, status) VALUES (?, ?, ?, ?, ?, 'draft')").run(
        id, src, q.q.trim(), JSON.stringify(q.options.map((o) => o.trim())), q.explain.trim(),
      );
      for (const p of qPoints[n]) db.prepare('INSERT INTO question_point VALUES (?, ?)').run(id, p);
    }
    const rid = nextId('match_round', 'r');
    const mid = nextId('match_item', 'm');
    let rPos = nextPos('match_round');
    const item = (round: string, slot: string | null, pos: number, text: string, level: TestLevel | null) => {
      const id = mid();
      db.prepare('INSERT INTO match_item (id, round_id, slot_id, pos, wiki, level) VALUES (?, ?, ?, ?, ?, ?)').run(
        id, round, slot, pos, input.wiki?.[text] ?? null, level,
      );
      db.prepare("INSERT INTO match_item_text (id, lang, text, status) VALUES (?, ?, ?, 'draft')").run(id, src, text);
      return id;
    };
    for (const [n, r] of rounds.entries()) {
      const id = rid();
      const kind = ru.kinds[r.kind as keyof typeof ru.kinds];
      db.prepare('INSERT INTO match_round VALUES (?, ?, ?, ?)').run(id, topicId, rPos++, r.kind);
      db.prepare("INSERT INTO match_round_text (id, lang, title, hint, status) VALUES (?, ?, ?, ?, 'draft')").run(id, src, kind.title, kind.hint);
      r.slots.forEach((s, k) => {
        const slot = item(id, null, k, s.label, s.level);
        for (const p of sPoints[n][k]) db.prepare('INSERT INTO match_item_point VALUES (?, ?)').run(slot, p);
        s.answers.forEach((a, c) => item(id, slot, c, a, null));
      });
    }
    for (const [id, l] of Object.entries(input.levels ?? {})) db.prepare('UPDATE match_item SET level = ? WHERE id = ?').run(l, id);
  });
  console.log(`written: +${questions.length} questions, +${rounds.length} rounds, ${Object.keys(input.levels ?? {}).length} slot levels`);
  console.log(`now: ${summary()}`);
}
