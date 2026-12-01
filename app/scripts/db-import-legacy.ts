/**
 * One-time import of programm/, tests/, facts/, entities/, i18n/ and progress.json into a new DB,
 * followed by a reconciliation: everything is read back through the server's loaders and compared
 * with the sources. The sources are only read. The DB appears at its path only if nothing differs.
 * Usage: tsx scripts/db-import-legacy.ts [file.db]
 */
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { createDb, defaultDbFile, loadFacts, loadProgram, loadProgress, loadTest, openDb, saveProgress, testTopics, transaction } from '../server/db.ts';
import { entitiesDir, localizeProgram, nodeSource, programFile, readJson, type NodeTranslation, type Registry, type Sitelinks } from '../server/i18n.ts';
import { indexProgram, parseProgram } from '../server/parseProgram.ts';
import type { Person, ProgramNode, ProgressState, TopicTest, Work } from '../src/types.ts';
import { ruName } from './wikidata.ts';

const target = path.resolve(process.argv[2] ?? defaultDbFile);
if (fs.existsSync(target)) throw new Error(`${target} exists; the import never overwrites a database`);
const root = path.resolve(entitiesDir, '..');
const tmp = `${target}.import-${process.pid}`;

// --- sources
const roots = parseProgram(path.join(root, 'programm'));
const index = indexProgram(roots);
const jsonFiles = (dir: string) =>
  (fs.readdirSync(path.join(root, dir), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ topicId: f.replace(/\\/g, '/').replace(/\.json$/, ''), data: JSON.parse(fs.readFileSync(path.join(root, dir, f), 'utf8')) }));
const tests: { topicId: string; data: TopicTest }[] = jsonFiles('tests');
const facts: { topicId: string; data: { basic: string[]; advanced: string[] } }[] = jsonFiles('facts');
const peopleReg = readJson<Registry>(path.join(entitiesDir, 'people.json'), {});
const worksReg = readJson<Registry>(path.join(entitiesDir, 'works.json'), {});
const sitelinks = readJson<Sitelinks>(path.join(entitiesDir, 'sitelinks.json'), {});
const progressText = fs.readFileSync(path.join(root, 'app', 'data', 'progress.json'), 'utf8');
const progress = JSON.parse(progressText) as ProgressState;

for (const { topicId } of [...tests, ...facts]) if (!index.has(topicId)) throw new Error(`no topic ${topicId}`);
for (const kind of ['tests', 'facts']) {
  if (fs.existsSync(path.join(root, 'i18n', 'en', kind))) throw new Error(`i18n/en/${kind} exists, but the import does not read it`);
}

fs.mkdirSync(path.join(root, 'app', 'data', 'backup'), { recursive: true });
fs.writeFileSync(path.join(root, 'app', 'data', 'backup', `progress-${Date.now()}.json`), progressText);

/** Names from the first pass lost their disambiguator; the article title still has it. */
const personRu = (key: string) => {
  const e = peopleReg[key];
  const article = e?.q ? sitelinks[e.q]?.ru : undefined;
  return article && !e.checked ? ruName({ id: e.q!, ru: e.ru, aliases: [], sites: { ru: article }, types: [], creators: [] }, true) : e?.ru;
};

// --- import
const db = createDb(tmp);
const insert = (table: string, n: number) => {
  const st = db.prepare(`INSERT INTO ${table} VALUES (${Array(n).fill('?').join(', ')})`);
  return (...values: (string | number | null)[]) => void st.run(...values);
};
const ids: Record<string, number> = {};
const nextId = (prefix: string) => `${prefix}${(ids[prefix] = (ids[prefix] ?? 0) + 1)}`;
const personIds = new Map<string, string>();
const workIds = new Map<string, string>();

transaction(db, () => {
  const put = {
    node: insert('node', 4), nodeText: insert('node_text', 8), person: insert('person', 3), personText: insert('person_text', 6),
    work: insert('work', 3), workText: insert('work_text', 6), workAuthor: insert('work_author', 3), nodePerson: insert('node_person', 4),
    nodeWork: insert('node_work', 5), wiki: insert('wiki_link', 3), question: insert('question', 5), questionText: insert('question_text', 8),
    round: insert('match_round', 4), roundText: insert('match_round_text', 7), item: insert('match_item', 5), itemText: insert('match_item_text', 6),
    fact: insert('fact', 4), factText: insert('fact_text', 6),
  };
  const personId = (key: string) => {
    let id = personIds.get(key);
    if (!id) {
      personIds.set(key, (id = nextId('p')));
      const e = peopleReg[key];
      put.person(id, e?.q ?? null, 0);
      put.personText(id, 'en', key, 'draft', 1, null);
      const ru = personRu(key);
      if (ru) put.personText(id, 'ru', ru, 'draft', 1, 1);
    }
    return id;
  };
  const workId = (w: Work) => {
    let id = workIds.get(w.key);
    if (!id) {
      workIds.set(w.key, (id = nextId('w')));
      const e = worksReg[w.key];
      put.work(id, e?.q ?? null, 0);
      put.workText(id, 'en', w.title, 'draft', 1, null);
      if (e?.ru) put.workText(id, 'ru', e.ru, 'draft', 1, 1);
      (w.authors ?? []).forEach((a, pos) => put.workAuthor(id!, personId(a.key), pos));
    }
    return id;
  };
  const walk = (n: ProgramNode, parent: string | null, pos: number, tr: Record<string, NodeTranslation>) => {
    put.node(n.id, parent, n.level, pos);
    put.nodeText(n.id, 'en', n.title, n.intro ?? null, JSON.stringify(n.bullets), 'draft', 1, null);
    const t = tr[n.id];
    if (t && t.src === nodeSource(n)) {
      // The intro had no translation in the files, so it stays in English until the topic pass.
      put.nodeText(n.id, 'ru', t.title, n.intro ?? null, JSON.stringify(t.bullets ?? n.bullets), 'draft', 1, 1);
    }
    (n.people ?? []).forEach((p, i) => put.nodePerson(n.id, i, personId(p.key), p.type));
    (n.works ?? []).forEach((w, i) => put.nodeWork(n.id, i, workId(w), w.type, w.date ?? null));
    n.children.forEach((c, i) => walk(c, n.id, i, tr));
  };
  roots.forEach((era, i) => walk(era, null, i, readJson(programFile('ru', era.id), {})));

  for (const [qid, titles] of Object.entries(sitelinks)) {
    for (const [lang, title] of Object.entries(titles)) put.wiki(qid, lang, title);
  }
  for (const { topicId, data } of tests) {
    data.questions.forEach((q, pos) => {
      const id = nextId('q');
      put.question(id, topicId, pos, q.level, q.answer);
      put.questionText(id, 'ru', q.q, JSON.stringify(q.options), q.explain ?? null, 'draft', 1, null);
    });
    const wiki = data.match?.wiki ?? {};
    (data.match?.rounds ?? []).forEach((r, pos) => {
      const round = nextId('r');
      put.round(round, topicId, pos, r.kind ?? null);
      put.roundText(round, 'ru', r.title, r.hint ?? null, 'draft', 1, null);
      const item = (text: string, slot: string | null, at: number) => {
        const id = nextId('m');
        put.item(id, round, slot, at, wiki[text] ?? null);
        put.itemText(id, 'ru', text, 'draft', 1, null);
        return id;
      };
      r.slots.forEach((s, i) => {
        const slot = item(s.label, null, i);
        s.answers.forEach((a, j) => item(a, slot, j));
      });
    });
  }
  for (const { topicId, data } of facts) {
    for (const level of ['basic', 'advanced'] as const) {
      data[level].forEach((text, pos) => {
        const id = nextId('f');
        put.fact(id, topicId, level, pos);
        put.factText(id, 'ru', text, 'draft', 1, null);
      });
    }
  }
  saveProgress(db, progress);
});
db.close();

// --- reconciliation, from the file on disk
const read = openDb(tmp);
const problems: string[] = [];
const same = (what: string, a: unknown, b: unknown) => {
  if (!isDeepStrictEqual(a, b)) problems.push(`${what}\n    source: ${JSON.stringify(a)?.slice(0, 300)}\n    db:     ${JSON.stringify(b)?.slice(0, 300)}`);
};
/** JSON drops undefined fields, like the API does. */
const plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

const keyOf = new Map([...personIds, ...workIds].map(([key, id]) => [id, key]));
const withKeys = (n: ProgramNode): ProgramNode => {
  const named = <T extends { key: string }>(x: T): T => ({ ...x, key: keyOf.get(x.key)! });
  return {
    ...n,
    ...(n.people && { people: n.people.map((p): Person => named(p)) }),
    ...(n.works && { works: n.works.map((w): Work => ({ ...named(w), ...(w.authors && { authors: w.authors.map(named) }) })) }),
  };
};
let renamed = 0;
let links = 0;
for (const lang of ['en', 'ru'] as const) {
  const want = [...indexProgram(localizeProgram(roots, lang))];
  const got = [...indexProgram(loadProgram(read, lang))];
  same(`${lang}: ids and order`, want.map(([id]) => id), got.map(([id]) => id));
  const person = <T extends Person | { key: string; name: string }>(p: T): T => {
    const ru = lang === 'ru' ? personRu(p.key) : undefined;
    if (ru && ru !== p.name) renamed++;
    return { ...p, name: ru ?? p.name };
  };
  want.forEach(([id, { node, parent }], i) => {
    const b = got[i]?.[1];
    const strip = (n: ProgramNode) => ({ ...n, children: n.children.map((c) => c.id) });
    const expected = {
      ...node,
      ...(node.people && { people: node.people.map(person) }),
      ...(node.works && { works: node.works.map((w) => ({ ...w, ...(w.authors && { authors: w.authors.map(person) }) })) }),
    };
    links += (node.people ?? []).filter((p) => p.link).length + (node.works ?? []).filter((w) => w.link).length;
    same(`${lang}: ${id}`, plain(strip(expected)), b && plain(strip(withKeys(b.node))));
    same(`${lang}: parent of ${id}`, parent?.id, b?.parent?.id);
  });
}

same('topics with tests', tests.map((t) => t.topicId).sort(), testTopics(read).sort());
for (const { topicId, data } of tests) {
  const { tr: _tr, title: _t, ...got } = loadTest(read, topicId) ?? { tr: {}, title: '' };
  const { title: _s, ...want } = data;
  same(`test ${topicId}`, want, plain(got));
}
const gotFacts = loadFacts(read);
same('fact topics', facts.map((f) => f.topicId).sort(), [...new Set(gotFacts.map((f) => f.topicId))].sort());
for (const { topicId, data } of facts) {
  for (const level of ['basic', 'advanced'] as const) {
    same(`facts ${level} ${topicId}`, data[level], gotFacts.filter((f) => f.topicId === topicId && f.level === level).map((f) => f.text));
  }
}
same('progress', progress, plain(loadProgress(read)));
same('registry people used', [], Object.keys(peopleReg).filter((k) => !personIds.has(k)));
same('registry works used', [], Object.keys(worksReg).filter((k) => !workIds.has(k)));
same('foreign keys', [], read.prepare('PRAGMA foreign_key_check').all());
if (fs.readFileSync(path.join(root, 'app', 'data', 'progress.json'), 'utf8') !== progressText) problems.push('progress.json changed during the import');
read.exec('PRAGMA wal_checkpoint(TRUNCATE)');
read.close();

const items = Object.values(progress.items);
console.log(`nodes ${index.size}, people ${personIds.size}, works ${workIds.size}`);
console.log(`tests ${tests.length} (questions ${ids.q}, rounds ${ids.r}, items ${ids.m}), fact files ${facts.length} (facts ${ids.f})`);
console.log(`progress ${items.length}, notes ${items.reduce((n, i) => n + i.notes.length, 0)}`);
console.log(`links compared ${links}, Russian names restored in ${renamed} places`);
if (problems.length) {
  console.log(problems.slice(0, 20).map((p) => `DIFF ${p}`).join('\n'));
  console.log(`${problems.length} differences, no database written; the attempt is kept at ${tmp}`);
  process.exit(1);
}
fs.renameSync(tmp, target);
console.log(`0 differences, written ${target}`);
