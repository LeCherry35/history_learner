/**
 * Translation of one topic.
 *   topic.ts pull <topicId> <work.json>    sources, numbered, with Wikidata candidates
 *   topic.ts push <topicId> <answer.json>  validates the answer and writes i18n/ and entities/
 * Answer: { facts: {n: en}, tests: {n: en}, people: {key: {q, ru}}, works: {key: {q, ru}} }.
 */
import fs from 'node:fs';
import path from 'node:path';
import { indexProgram, parseProgram } from '../server/parseProgram.ts';
import { entitiesDir, i18nDir, readJson, type Entity, type Registry, type Sitelinks } from '../server/i18n.ts';
import { isKind } from '../src/testMix.ts';
import type { TopicTest } from '../src/types.ts';
import { call, loadItems, resolveTitles, type Item } from './wikidata.ts';

const [cmd, topicId, file] = process.argv.slice(2);
const root = path.resolve(entitiesDir, '..');
const index = indexProgram(parseProgram(path.join(root, 'programm')));
const topic = index.get(topicId)?.node;
if (!topic || topic.level !== 'topic' || !file) throw new Error('usage: topic.ts pull|push <topicId> <file>');

const CYRILLIC = /[а-яё]/i;
const source = <T,>(kind: string) => readJson<T | null>(path.join(root, kind, `${topicId}.json`), null);
const factsSrc = source<{ basic: string[]; advanced: string[] }>('facts');
const testSrc = source<TopicTest>('tests');
const unique = (xs: string[]) => [...new Set(xs)].filter((s) => CYRILLIC.test(s));
const facts = factsSrc ? unique([...factsSrc.basic, ...factsSrc.advanced]) : [];
const tests = testSrc
  ? unique([
      ...testSrc.questions.flatMap((q) => [q.q, ...q.options, ...(q.explain ? [q.explain] : [])]),
      ...(testSrc.match?.rounds ?? []).flatMap((r) => [
        ...(isKind(r.kind) ? [] : [r.title, ...(r.hint ? [r.hint] : [])]),
        ...r.slots.flatMap((s) => [s.label, ...s.answers]),
      ]),
    ])
  : [];
const works = new Map(topic.children.flatMap((p) => p.works ?? []).map((w) => [w.key, w]));
const people = new Set([
  ...topic.children.flatMap((p) => (p.people ?? []).map((x) => x.key)),
  ...[...works.values()].flatMap((w) => (w.authors ?? []).map((a) => a.key)),
]);

const regFile = (name: string) => path.join(entitiesDir, `${name}.json`);
const brief = (i: Item) => ({ q: i.id, en: i.en, ru: i.sites.ru ?? i.ru, born: i.born, died: i.died });

async function pull() {
  const regs = { people: readJson<Registry>(regFile('people'), {}), works: readJson<Registry>(regFile('works'), {}) };
  const titles = [...[...people].filter((k) => !(k in regs.people)), ...[...works.values()].filter((w) => !(w.key in regs.works)).map((w) => w.title)];
  const found = await resolveTitles(titles);
  const items = await loadItems([...found.values()]);
  const describe = async (key: string, title: string, reg: Registry) => {
    if (reg[key]?.checked) return { key, checked: reg[key] };
    if (reg[key] || items.get(found.get(title) ?? '')) return { key, ...(reg[key] && { auto: reg[key] }) };
    const { search } = await call('https://www.wikidata.org/w/api.php', { action: 'wbsearchentities', search: title, language: 'en', limit: '4' });
    const candidates = search.map((s: any) => ({ q: s.id, en: s.label, about: s.description }));
    return { key, candidates };
  };
  const article = (title: string) => {
    const item = items.get(found.get(title) ?? '');
    return item ? { article: brief(item) } : {};
  };
  const out = {
    topic: topic!.title,
    points: topic!.children,
    people: [] as object[],
    works: [] as object[],
    facts: facts.map((s, i) => [i + 1, s]),
    tests: tests.map((s, i) => [i + 1, s]),
    testSource: testSrc,
  };
  for (const k of people) out.people.push({ ...(await describe(k, k, regs.people)), ...article(k) });
  for (const w of works.values()) out.works.push({ ...(await describe(w.key, w.title, regs.works)), ...article(w.title) });
  const { points, ...rest } = out;
  const lines = (xs: unknown[]) => `[\n${xs.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n]`;
  const slim = points.map((p) => ({ point: p.title, people: p.people?.map((x) => `${x.name} (${x.type})`), works: p.works?.map((w) => `${w.key} (${w.type}, ${w.date ?? '-'})`) }));
  fs.writeFileSync(
    file,
    `{"topic": ${JSON.stringify(rest.topic)},\n"points": ${lines(slim)},\n"people": ${lines(rest.people)},\n"works": ${lines(rest.works)},\n` +
      `"facts": ${lines(rest.facts)},\n"tests": ${lines(rest.tests)},\n` +
      `"questions": ${lines(rest.testSource?.questions ?? [])},\n"match": ${JSON.stringify(rest.testSource?.match ?? null, null, 1)}}\n`,
  );
  console.log(`people ${people.size}, works ${works.size}, facts ${facts.length}, test strings ${tests.length}`);
}

function writeAtomic(target: string, text: string) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, target);
}

/** Registry files are shared by parallel pushes, so they are read and written under a lock. */
async function withLock(fn: () => void) {
  const lock = path.join(entitiesDir, '.lock');
  for (let i = 0; ; i++) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch {
      if (i > 120) throw new Error(`${lock} is held; remove it if no push is running`);
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  try {
    fn();
  } finally {
    fs.rmdirSync(lock);
  }
}

async function push() {
  const answer = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors: string[] = [];
  const dict = (kind: 'facts' | 'tests', strings: string[]) => {
    const out: Record<string, string> = {};
    strings.forEach((s, i) => {
      const v = answer[kind]?.[i + 1];
      if (typeof v !== 'string' || !v.trim()) errors.push(`${kind} ${i + 1}: missing`);
      else if (CYRILLIC.test(v)) errors.push(`${kind} ${i + 1}: Cyrillic in "${v}"`);
      else out[s] = v;
    });
    for (const n of Object.keys(answer[kind] ?? {})) if (!strings[Number(n) - 1]) errors.push(`${kind} ${n}: no such string`);
    return out;
  };
  const factsTr = dict('facts', facts);
  const testsTr = dict('tests', tests);
  const show = (s: string) => testsTr[s] ?? s;
  for (const q of testSrc?.questions ?? []) {
    if (new Set(q.options.map(show)).size !== q.options.length) errors.push(`same options in "${q.q}"`);
  }
  for (const r of testSrc?.match?.rounds ?? []) {
    const cards = r.slots.flatMap((s) => s.answers).map(show);
    const labels = r.slots.map((s) => show(s.label));
    if (new Set(cards).size !== cards.length) errors.push(`same cards in "${r.title}"`);
    if (new Set(labels).size !== labels.length) errors.push(`same slot labels in "${r.title}"`);
  }

  const given: ['people' | 'works', string, Entity][] = [];
  for (const [kind, keys] of [['people', [...people]], ['works', [...works.keys()]]] as const) {
    const reg = readJson<Registry>(regFile(kind), {});
    for (const key of keys) {
      const e = answer[kind]?.[key];
      if (reg[key]?.checked && !e) continue;
      if (!e || !(e.q === null || /^Q\d+$/.test(e.q)) || !e.ru?.trim()) errors.push(`${kind} "${key}": needs q (Q… or null) and ru`);
      else given.push([kind, key, { q: e.q, ru: e.ru.trim(), checked: true }]);
    }
    for (const key of Object.keys(answer[kind] ?? {})) if (!(keys as string[]).includes(key)) errors.push(`${kind} "${key}": not in the topic`);
  }
  const items = await loadItems(given.flatMap(([, , e]) => (e.q ? [e.q] : [])));
  for (const [kind, key, e] of given) if (e.q && !items.get(e.q)?.id) errors.push(`${kind} "${key}": ${e.q} does not exist`);
  if (errors.length) {
    console.log(errors.join('\n'));
    console.log(`${errors.length} errors, nothing written`);
    process.exit(1);
  }

  if (factsSrc) writeAtomic(path.join(i18nDir, 'en', 'facts', `${topicId}.json`), JSON.stringify(factsTr, null, 1) + '\n');
  if (testSrc) writeAtomic(path.join(i18nDir, 'en', 'tests', `${topicId}.json`), JSON.stringify(testsTr, null, 1) + '\n');
  await withLock(() => {
    const regs = { people: readJson<Registry>(regFile('people'), {}), works: readJson<Registry>(regFile('works'), {}) };
    const links = readJson<Sitelinks>(regFile('sitelinks'), {});
    for (const [kind, key, e] of given) {
      const old = regs[kind][key];
      if (old?.checked) {
        if (old.q !== e.q || old.ru !== e.ru) console.log(`KEPT ${kind} "${key}": registry ${old.q} ${old.ru}, answer ${e.q} ${e.ru}`);
        continue;
      }
      regs[kind][key] = e;
      const item = e.q ? items.get(e.q) : undefined;
      if (item) links[item.id] = { ...(item.sites.en && { en: item.sites.en }), ...(item.sites.ru && { ru: item.sites.ru }) };
      // For the author of the answer to compare the key with what the id really is.
      console.log(`${kind} "${key}" => ${e.q ?? 'null'} ${item ? `${item.en} / ${item.sites.ru ?? '-'} ${item.born ?? ''}..${item.died ?? ''}` : ''}`);
    }
    for (const [name, data] of [['people', regs.people], ['works', regs.works], ['sitelinks', links]] as const) {
      const rows = Object.keys(data).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(data[k])}`);
      writeAtomic(regFile(name), `{\n${rows.join(',\n')}\n}\n`);
    }
  });
  console.log(`written: facts ${facts.length}, tests ${tests.length}, entities ${given.length}`);
}

await (cmd === 'pull' ? pull() : push());
