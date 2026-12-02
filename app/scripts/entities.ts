/**
 * Fills `entities/` with Wikidata ids, Russian names and article titles.
 * Usage: tsx scripts/entities.ts <report.json> [era folder]
 * Entries already in the registry are kept; doubtful matches go to the report only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseProgram } from '../server/parseProgram.ts';
import { entitiesDir, readJson, type Registry, type Sitelinks } from '../server/i18n.ts';
import { HUMAN, loadItems, NOT_A_WORK, norm, resolveTitles, ruName, type Item } from './wikidata.ts';
import type { ProgramNode } from '../src/types.ts';

const [reportFile, era] = process.argv.slice(2);
if (!reportFile) throw new Error('usage: entities.ts <report.json> [era folder]');

/** Year range of a topic heading: "(c. 3100 – 2686 BC)" → [-3100, -2686]. */
function yearsOf(title: string): [number, number] | null {
  const text = title.match(/\(([^()]*)\)\s*$/)?.[1].replace(/(\d),(?=\d{3})/g, '$1') ?? '';
  if (/(st|nd|rd|th)\b/.test(text)) return null;
  const nums = [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (!nums.length) return null;
  const bc = /BC/.test(text);
  const ad = /AD/.test(text);
  const first = bc ? -nums[0] : nums[0];
  const last = /present/.test(text) ? new Date().getFullYear() : nums[nums.length - 1];
  return [first, bc && !ad ? -last : last];
}

const roots = parseProgram(path.resolve(entitiesDir, '..', 'programm')).filter((r) => !era || r.id === era);
const people = new Map<string, [number, number][]>();
const works = new Map<string, { title: string; authors: string[] }>();
const visit = (n: ProgramNode, years: [number, number] | null) => {
  if (n.level === 'topic') years = yearsOf(n.title);
  for (const key of [...(n.people ?? []), ...(n.works ?? []).flatMap((w) => w.authors ?? [])].map((a) => a.key)) {
    people.set(key, [...(people.get(key) ?? []), ...(years ? [years] : [])]);
  }
  for (const w of n.works ?? []) works.set(w.key, { title: w.title, authors: (w.authors ?? []).map((a) => a.key) });
  n.children.forEach((c) => visit(c, years));
};
roots.forEach((r) => visit(r, null));

const file = (name: string) => path.join(entitiesDir, name);
const peopleReg = readJson<Registry>(file('people.json'), {});
const worksReg = readJson<Registry>(file('works.json'), {});
const sitelinks = readJson<Sitelinks>(file('sitelinks.json'), {});

const newPeople = [...people.keys()].filter((k) => !(k in peopleReg));
const newWorks = [...works.keys()].filter((k) => !(k in worksReg));
const found = await resolveTitles([...newPeople, ...newWorks.map((k) => works.get(k)!.title)]);
const known = [...Object.values(peopleReg), ...Object.values(worksReg)].flatMap((e) => (e.q ? [e.q] : []));
const items = await loadItems([...found.values(), ...known]);

const report: { kind: string; key: string; reason: string; match?: object }[] = [];
const names = (i: Item) => [i.en, i.sites.en, ...i.aliases].flatMap((s) => (s ? [norm(s)] : []));
const doubt = (kind: string, key: string, reason: string, i?: Item) =>
  report.push({ kind, key, reason, ...(i && { match: { q: i.id, en: i.en, ru: i.ru, born: i.born, died: i.died, types: i.types } }) });

for (const key of newPeople) {
  const item = items.get(found.get(key) ?? '');
  const spans = people.get(key)!;
  if (!item) doubt('person', key, 'no article');
  else if (!item.types.includes(HUMAN)) doubt('person', key, 'not a human', item);
  else if (!names(item).includes(norm(key))) doubt('person', key, 'another name', item);
  else if (item.born === undefined && item.died === undefined) doubt('person', key, 'no life dates', item);
  else if (
    spans.length &&
    !spans.some(([a, b]) => (item.born ?? item.died! - 60) <= b + 10 && (item.died ?? item.born! + 70) >= a - 60)
  ) doubt('person', key, 'life dates outside the topic', item);
  else peopleReg[key] = { q: item.id, ru: ruName(item, true) };
}

for (const key of newWorks) {
  const { title, authors } = works.get(key)!;
  const item = items.get(found.get(title) ?? '');
  const authorQs = authors.map((a) => peopleReg[a]?.q ?? found.get(a)).filter(Boolean) as string[];
  if (!item) doubt('work', key, 'no article');
  else if (item.types.some((t) => NOT_A_WORK.has(t))) doubt('work', key, 'not a work', item);
  else if (!names(item).includes(norm(title))) doubt('work', key, 'another name', item);
  else if (authorQs.length && item.creators.length && !item.creators.some((c) => authorQs.includes(c))) doubt('work', key, 'another author', item);
  else if (!item.creators.length && title.split(/\s+/).length === 1) doubt('work', key, 'one-word title without author', item);
  else worksReg[key] = { q: item.id, ru: ruName(item, false) };
}

for (const e of [...Object.values(peopleReg), ...Object.values(worksReg)]) {
  const item = e.q ? items.get(e.q) : undefined;
  if (!item) continue;
  sitelinks[e.q!] = { ...(item.sites.en && { en: item.sites.en }), ...(item.sites.ru && { ru: item.sites.ru }) };
}

const save = (name: string, data: Record<string, unknown>) => {
  const sorted = Object.keys(data).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(data[k])}`);
  fs.writeFileSync(file(name), `{\n${sorted.join(',\n')}\n}\n`);
};
fs.mkdirSync(entitiesDir, { recursive: true });
save('people.json', peopleReg);
save('works.json', worksReg);
save('sitelinks.json', sitelinks);
fs.writeFileSync(reportFile, JSON.stringify(report, null, 1));
const noRu = (r: Registry) => Object.values(r).filter((e) => !e.ru).length;
console.log(`people +${newPeople.length - report.filter((r) => r.kind === 'person').length} of ${newPeople.length}, no ru: ${noRu(peopleReg)}`);
console.log(`works +${newWorks.length - report.filter((r) => r.kind === 'work').length} of ${newWorks.length}, no ru: ${noRu(worksReg)}`);
const reasons: Record<string, number> = {};
for (const r of report) reasons[`${r.kind}: ${r.reason}`] = (reasons[`${r.kind}: ${r.reason}`] ?? 0) + 1;
console.log(reasons);
