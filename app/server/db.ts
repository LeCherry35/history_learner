import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { ruDate } from './i18n.ts';
import { LANGS, type Lang, type ProgramNode, type ProgressState, type TestLevel, type TopicTest, type WikiLink } from '../src/types.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
export const defaultDbFile = path.resolve(here, '..', 'data', 'learner.db');

/** Language the content of a table is written in; the other languages are translations of it. */
export const SOURCE = { program: 'en', content: 'ru' } as const satisfies Record<string, Lang>;

const SCHEMA_VERSION = 2;
/** Upgrades of an existing database: version → SQL that brings it there from the previous one. */
const MIGRATIONS: Record<number, string> = {
  2: `CREATE TABLE answer (
    item_id  TEXT NOT NULL,
    at       TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    correct  INTEGER NOT NULL CHECK (correct IN (0, 1)),
    points   INTEGER NOT NULL,
    PRIMARY KEY (item_id, at)
  ) STRICT;`,
};

export function openDb(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 10000; PRAGMA foreign_keys = ON;');
  migrate(db);
  return db;
}

const setSchema = (db: DatabaseSync, version: number) =>
  void db.prepare("INSERT INTO meta VALUES ('schema', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(String(version));

/** A new, empty file is left to `createDb`. */
function migrate(db: DatabaseSync) {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'meta'").get()) return;
  const from = Number(db.prepare("SELECT value FROM meta WHERE key = 'schema'").get()?.value ?? 1);
  for (let v = from + 1; v <= SCHEMA_VERSION; v++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[v]);
      setSchema(db, v);
    });
  }
}

export function createDb(file: string): DatabaseSync {
  const db = openDb(file);
  db.exec(fs.readFileSync(path.join(here, 'schema.sql'), 'utf8'));
  setSchema(db, SCHEMA_VERSION);
  return db;
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

type Row = Record<string, any>;
const all = (db: DatabaseSync, sql: string, ...args: (string | number)[]) => db.prepare(sql).all(...args) as Row[];

/** Texts of a table in a language: a missing or outdated translation gives way to the source. */
function texts(db: DatabaseSync, table: string, lang: Lang, source: Lang): Map<string, Row> {
  return new Map(
    all(
      db,
      `SELECT s.*, t.id IS NOT NULL AS translated, ${columnsOf(table).map((c) => `t.${c} AS t_${c}`).join(', ')}
       FROM ${table} s LEFT JOIN ${table} t ON t.id = s.id AND t.lang = ? AND (t.lang = s.lang OR t.src_rev = s.rev)
       WHERE s.lang = ?`,
      lang,
      source,
    ).map((r) => [r.id, Object.fromEntries(columnsOf(table).map((c) => [c, r.translated ? r[`t_${c}`] : r[c]]))]),
  );
}

/** The translated columns of each text table. */
export const TEXT_COLUMNS: Record<string, string[]> = {
  node_text: ['title', 'intro', 'bullets'],
  person_text: ['name'],
  work_text: ['title'],
  question_text: ['q', 'options', 'explain'],
  match_round_text: ['title', 'hint'],
  match_item_text: ['text'],
  fact_text: ['text'],
};
const columnsOf = (table: string) => TEXT_COLUMNS[table];

/** Ids and levels only: all the status rules need. */
export function loadStructure(db: DatabaseSync): ProgramNode[] {
  const rows = all(db, 'SELECT * FROM node ORDER BY pos');
  const nodes = new Map<string, ProgramNode>(rows.map((r) => [r.id, { id: r.id, title: '', level: r.level, children: [], bullets: [] }]));
  for (const r of rows) if (r.parent_id) nodes.get(r.parent_id)!.children.push(nodes.get(r.id)!);
  return rows.filter((r) => !r.parent_id).map((r) => nodes.get(r.id)!);
}

/** The whole program in a language; ids and keys are the same in every language. */
export function loadProgram(db: DatabaseSync, lang: Lang): ProgramNode[] {
  const nodeText = texts(db, 'node_text', lang, SOURCE.program);
  const personText = texts(db, 'person_text', lang, SOURCE.program);
  const workText = texts(db, 'work_text', lang, SOURCE.program);

  const titles = new Map<string, Partial<Record<Lang, string>>>();
  for (const r of all(db, 'SELECT * FROM wiki_link')) titles.set(r.qid, { ...titles.get(r.qid), [r.lang]: r.title });
  const linkOf = (qid: string | null): { link?: WikiLink } => {
    const t = qid ? titles.get(qid) : undefined;
    const found = [lang, ...LANGS.filter((l) => l !== lang)].find((l) => t?.[l]);
    if (!found) return {};
    return { link: { lang: found, url: `https://${found}.wikipedia.org/wiki/${encodeURIComponent(t![found]!.replace(/ /g, '_'))}` } };
  };
  const qids = (table: string) => new Map(all(db, `SELECT id, qid FROM ${table}`).map((r) => [r.id, r.qid]));
  const personQ = qids('person');
  const workQ = qids('work');
  const person = (id: string) => ({ key: id, name: personText.get(id)!.name as string, ...linkOf(personQ.get(id)) });
  const authors = new Map<string, ReturnType<typeof person>[]>();
  for (const r of all(db, 'SELECT * FROM work_author ORDER BY work_id, pos')) {
    authors.set(r.work_id, [...(authors.get(r.work_id) ?? []), person(r.person_id)]);
  }

  const nodes = new Map<string, ProgramNode>();
  const roots: ProgramNode[] = [];
  const rows = all(db, 'SELECT * FROM node ORDER BY pos');
  for (const r of rows) {
    const t = nodeText.get(r.id)!;
    nodes.set(r.id, { id: r.id, title: t.title, level: r.level, children: [], bullets: JSON.parse(t.bullets), ...(t.intro && { intro: t.intro }) });
  }
  for (const r of rows) (r.parent_id ? nodes.get(r.parent_id)!.children : roots).push(nodes.get(r.id)!);
  for (const r of all(db, 'SELECT * FROM node_person ORDER BY node_id, pos')) {
    (nodes.get(r.node_id)!.people ??= []).push({ ...person(r.person_id), type: r.type });
  }
  for (const r of all(db, 'SELECT * FROM node_work ORDER BY node_id, pos')) {
    const date = r.date && lang === 'ru' ? (ruDate(r.date) ?? r.date) : r.date;
    (nodes.get(r.node_id)!.works ??= []).push({
      key: r.work_id,
      title: workText.get(r.work_id)!.title,
      type: r.type,
      ...(date && { date }),
      ...(authors.has(r.work_id) && { authors: authors.get(r.work_id) }),
      ...linkOf(workQ.get(r.work_id)),
    });
  }
  return roots;
}

export const testTopics = (db: DatabaseSync): string[] =>
  all(db, 'SELECT topic_id FROM question UNION SELECT topic_id FROM match_round').map((r) => r.topic_id);

export const nodeTitle = (db: DatabaseSync, id: string, lang: Lang): string | undefined =>
  texts(db, 'node_text', lang, SOURCE.program).get(id)?.title;

/** A topic's test: source strings plus, per language, source string → translation. */
export function loadTest(db: DatabaseSync, topicId: string): TopicTest | null {
  const questions = all(db, 'SELECT * FROM question WHERE topic_id = ? ORDER BY pos', topicId);
  const rounds = all(db, 'SELECT * FROM match_round WHERE topic_id = ? ORDER BY pos', topicId);
  if (!questions.length && !rounds.length) return null;
  const items = all(
    db,
    'SELECT i.* FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE r.topic_id = ? ORDER BY i.pos',
    topicId,
  );
  const src = SOURCE.content;
  const byLang = (table: string) => new Map(LANGS.map((l) => [l, texts(db, table, l, src)]));
  const [qText, rText, iText] = [byLang('question_text'), byLang('match_round_text'), byLang('match_item_text')];
  const q = (id: string, l: Lang = src) => qText.get(l)!.get(id)!;
  const r = (id: string, l: Lang = src) => rText.get(l)!.get(id)!;
  const i = (id: string, l: Lang = src) => iText.get(l)!.get(id)!.text as string;

  const tr: NonNullable<TopicTest['tr']> = {};
  for (const lang of LANGS.filter((l) => l !== src)) {
    const dict: Record<string, string> = (tr[lang] = {});
    const add = (source: string | null, target: string | null) => {
      if (source && target && source !== target) dict[source] = target;
    };
    for (const { id } of questions) {
      const [a, b] = [q(id), q(id, lang)];
      add(a.q, b.q);
      add(a.explain, b.explain);
      const to = JSON.parse(b.options);
      JSON.parse(a.options).forEach((o: string, n: number) => add(o, to[n]));
    }
    for (const { id } of rounds) {
      add(r(id).title, r(id, lang).title);
      add(r(id).hint, r(id, lang).hint);
    }
    for (const { id } of items) add(i(id), i(id, lang));
  }

  const wiki = Object.fromEntries(items.filter((x) => x.wiki).map((x) => [i(x.id), x.wiki]));
  return {
    title: nodeTitle(db, topicId, src) ?? topicId,
    questions: questions.map((x) => ({
      id: x.id,
      level: x.level as TestLevel,
      q: q(x.id).q,
      options: JSON.parse(q(x.id).options),
      answer: x.answer,
      ...(q(x.id).explain && { explain: q(x.id).explain }),
    })),
    ...(rounds.length && {
      match: {
        rounds: rounds.map((x) => ({
          ...(x.kind && { kind: x.kind }),
          title: r(x.id).title,
          ...(r(x.id).hint && { hint: r(x.id).hint }),
          slots: items
            .filter((s) => s.round_id === x.id && !s.slot_id)
            .map((s) => {
              const cards = items.filter((c) => c.slot_id === s.id);
              return { label: i(s.id), answers: cards.map((c) => i(c.id)), ids: cards.map((c) => c.id) };
            }),
        })),
        ...(Object.keys(wiki).length && { wiki }),
      },
    }),
    tr,
  };
}

export interface FactRow {
  topicId: string;
  level: 'basic' | 'advanced';
  text: string;
  tr: Partial<Record<Lang, string>>;
}

/** All facts in the source language with their translations; a translation equal to the source is absent. */
export function loadFacts(db: DatabaseSync): FactRow[] {
  const byLang = new Map(LANGS.map((l) => [l, texts(db, 'fact_text', l, SOURCE.content)]));
  const text = (id: string, l: Lang) => byLang.get(l)!.get(id)!.text as string;
  return all(db, "SELECT * FROM fact ORDER BY topic_id, level = 'advanced', pos").map((r) => {
    const source = text(r.id, SOURCE.content);
    const tr = Object.fromEntries(LANGS.map((l) => [l, text(r.id, l)]).filter(([, t]) => t !== source));
    return { topicId: r.topic_id, level: r.level, text: source, tr };
  });
}

export function loadProgress(db: DatabaseSync): ProgressState {
  const items: ProgressState['items'] = {};
  for (const r of all(db, 'SELECT * FROM progress')) {
    items[r.node_id] = {
      order: r.ord,
      notes: [],
      ...(r.started_at && { startedAt: r.started_at }),
      ...(r.status && { status: r.status }),
      ...(r.completed_at && { completedAt: r.completed_at }),
    };
  }
  for (const r of all(db, 'SELECT * FROM note ORDER BY node_id, pos')) {
    items[r.node_id].notes.push({ id: r.id, text: r.text, createdAt: r.created_at, updatedAt: r.updated_at });
  }
  return { items };
}

/** Replaces the saved progress; call it inside a transaction. */
export function saveProgress(db: DatabaseSync, state: ProgressState) {
  db.exec('DELETE FROM note; DELETE FROM progress;');
  const item = db.prepare('INSERT INTO progress VALUES (?, ?, ?, ?, ?)');
  const note = db.prepare('INSERT INTO note VALUES (?, ?, ?, ?, ?, ?)');
  for (const [id, it] of Object.entries(state.items)) {
    item.run(id, it.status ?? null, it.order, it.startedAt ?? null, it.completedAt ?? null);
    it.notes.forEach((n, pos) => note.run(n.id, id, pos, n.text, n.createdAt, n.updatedAt));
  }
}
