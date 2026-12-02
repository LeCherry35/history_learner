/**
 * Reports missing, stale and conflicting translations. Exit code 1 on conflicts or stale entries;
 * missing ones are only counted unless --strict. Optional argument: list problems of paths containing it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { indexProgram, parseProgram } from '../server/parseProgram.ts';
import { entitiesDir, i18nDir, nodeSource, programFile, readJson, ruDate, type NodeTranslation, type Registry } from '../server/i18n.ts';
import { isKind } from '../src/testMix.ts';
import type { TopicTest } from '../src/types.ts';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const only = args.find((a) => !a.startsWith('--'));
const root = path.resolve(entitiesDir, '..');

const errors: string[] = [];
const missing: string[] = [];
const stat: Record<string, [number, number]> = {};
const count = (what: string, ok: boolean, where: string) => {
  const s = (stat[what] ??= [0, 0]);
  s[1]++;
  if (ok) s[0]++;
  else missing.push(`${what}: ${where}`);
};

const roots = parseProgram(path.join(root, 'programm'));
const people = readJson<Registry>(path.join(entitiesDir, 'people.json'), {});
const works = readJson<Registry>(path.join(entitiesDir, 'works.json'), {});
const usedPeople = new Set<string>();
const usedWorks = new Set<string>();

for (const era of roots) {
  const tr = readJson<Record<string, NodeTranslation>>(programFile('ru', era.id), {});
  const index = indexProgram([era]);
  for (const id of Object.keys(tr)) if (!index.has(id)) errors.push(`program: extra id ${id}`);
  for (const [id, { node }] of index) {
    const t = tr[id];
    if (t && t.src !== nodeSource(node)) errors.push(`program: stale ${id}`);
    if (t && (t.bullets ?? []).length !== node.bullets.length) errors.push(`program: bullet count of ${id}`);
    count('program', !!t, id);
    for (const w of node.works ?? []) {
      usedWorks.add(w.key);
      if (w.date && ruDate(w.date) === null) errors.push(`program: date "${w.date}" in ${id}`);
    }
    for (const a of [...(node.people ?? []), ...(node.works ?? []).flatMap((w) => w.authors ?? [])]) usedPeople.add(a.key);
  }
}

for (const [what, used, reg] of [['people', usedPeople, people], ['works', usedWorks, works]] as const) {
  for (const key of used) {
    count(`${what} registry`, key in reg, key);
    count(`${what} names`, !!reg[key]?.ru, key);
  }
  for (const key of Object.keys(reg)) if (!used.has(key)) errors.push(`${what}: extra entry ${key}`);
}

function jsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\\/g, '/'));
}

/** Strings of a test that are shown to the user; mixed rounds take title and hint from the UI dictionary. */
function testStrings(t: TopicTest): string[] {
  return [
    ...t.questions.flatMap((q) => [q.q, ...q.options, ...(q.explain ? [q.explain] : [])]),
    ...(t.match?.rounds ?? []).flatMap((r) => [
      ...(isKind(r.kind) ? [] : [r.title, ...(r.hint ? [r.hint] : [])]),
      ...r.slots.flatMap((s) => [s.label, ...s.answers]),
    ]),
  ];
}

const CYRILLIC = /[а-яё]/i;

for (const kind of ['tests', 'facts'] as const) {
  const sources = jsonFiles(path.join(root, kind));
  for (const f of jsonFiles(path.join(i18nDir, 'en', kind))) if (!sources.includes(f)) errors.push(`${kind}: no source for ${f}`);
  for (const f of sources) {
    const data = JSON.parse(fs.readFileSync(path.join(root, kind, f), 'utf8'));
    const strings = new Set<string>(kind === 'tests' ? testStrings(data) : [...data.basic, ...data.advanced]);
    const tr = readJson<Record<string, string>>(path.join(i18nDir, 'en', kind, f), {});
    for (const s of strings) if (CYRILLIC.test(s)) count(kind, !!tr[s], `${f}: ${s}`);
    for (const [s, v] of Object.entries(tr)) {
      if (!strings.has(s)) errors.push(`${kind}/${f}: extra key ${s}`);
      if (CYRILLIC.test(v)) errors.push(`${kind}/${f}: Cyrillic in "${v}"`);
    }
    if (kind !== 'tests') continue;
    const show = (s: string) => tr[s] ?? s;
    const test = data as TopicTest;
    for (const q of test.questions) {
      if (new Set(q.options.map(show)).size !== q.options.length) errors.push(`tests/${f}: same options in "${q.q}"`);
    }
    for (const r of test.match?.rounds ?? []) {
      const cards = r.slots.flatMap((s) => s.answers).map(show);
      if (new Set(cards).size !== cards.length) errors.push(`tests/${f}: same cards in "${r.title}"`);
    }
  }
}

for (const [what, [ok, all]] of Object.entries(stat)) console.log(`${what}: ${ok} / ${all}`);
if (only) missing.filter((m) => m.includes(only)).forEach((m) => console.log(`  missing ${m}`));
errors.filter((e) => !only || e.includes(only)).forEach((e) => console.log(`ERROR ${e}`));
console.log(`${errors.length} errors, ${missing.length} missing`);
process.exit(errors.length || (strict && missing.length) ? 1 : 0);
