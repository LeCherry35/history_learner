import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, type Lang, type Person, type ProgramNode, type TopicTest, type WikiLink, type Work } from '../src/types.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const i18nDir = path.join(root, 'i18n');
export const entitiesDir = path.join(root, 'entities');

/** Wikidata id (null = checked, no item) and the Russian name. */
export interface Entity {
  q: string | null;
  ru?: string;
  /** Confirmed by a person or a topic review; scripts must not change it. */
  checked?: boolean;
}

export type Registry = Record<string, Entity>;
export type Sitelinks = Record<string, Partial<Record<Lang, string>>>;

/** A program node's translation; `src` is the source it was made from, so a reworded source drops it. */
export interface NodeTranslation {
  src: string;
  title: string;
  bullets?: string[];
}

export function readJson<T>(file: string, fallback: T): T {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : fallback;
}

export const programFile = (lang: Lang, era: string) => path.join(i18nDir, lang, 'programm', `${era}.json`);

/** What a node's translation depends on. */
export const nodeSource = (n: ProgramNode) => [n.title, ...n.bullets].join('\n');

/** Strings of a test or fact file translated to each language; missing files give an empty map. */
export function contentTranslations(kind: 'tests' | 'facts', topicId: string): NonNullable<TopicTest['tr']> {
  return Object.fromEntries(
    LANGS.map((l) => [l, readJson<Record<string, string>>(path.join(i18nDir, l, kind, `${topicId}.json`), {})]),
  );
}

const ROMAN: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n: number) => {
  let out = '';
  for (const [v, s] of ROMAN) for (; n >= v; n -= v) out += s;
  return out;
};

/** "c. 7th–6th c. BC" → "ок. VII–VI вв. до н. э."; null when the date has a form the rules don't cover. */
export function ruDate(date: string): string | null {
  const out = date
    .replace(/(\d+)(?:st|nd|rd|th)(?:\s+c\.)?\s*–\s*(\d+)(?:st|nd|rd|th)\s+c\./g, (_, a, b) => `${roman(+a)}–${roman(+b)} вв.`)
    .replace(/(\d+)(?:st|nd|rd|th)\s+c\./g, (_, a) => `${roman(+a)} в.`)
    .replace(/(\d+)s\b/g, '$1-е')
    .replace(/\bc\.\s*/g, 'ок. ')
    .replace(/(\d),(?=\d{3})/g, '$1 ')
    .replace(/\s*\bBC\b/g, ' до н. э.')
    .replace(/\bAD\s+([^–]*\S)/g, '$1 н. э.')
    .replace(/\s+AD\b/g, ' н. э.')
    .replace(/^(.+?)\s+onward$/, 'с $1')
    .replace(/\bor later\b/g, 'или позже')
    .replace(/\bor\b/g, 'или')
    .replace(/\bcopy\b/g, 'копия')
    .replace(/\bmined pre-/g, 'добыча до ')
    .replace(/\blooted\b/g, 'вывезено в')
    .replace(/\bdestroyed\b/g, 'разрушено в')
    .replace(/\bpre-Islamic\b/g, 'доисламский период');
  return /[a-z]/i.test(out.replace(/[IVX]/g, '')) ? null : out;
}

/** Turns the source tree into the tree in a language; ids and keys stay the same. */
export function localizeProgram(roots: ProgramNode[], lang: Lang): ProgramNode[] {
  const people = readJson<Registry>(path.join(entitiesDir, 'people.json'), {});
  const works = readJson<Registry>(path.join(entitiesDir, 'works.json'), {});
  const sitelinks = readJson<Sitelinks>(path.join(entitiesDir, 'sitelinks.json'), {});

  const link = (e?: Entity): WikiLink | undefined => {
    const titles = e?.q ? sitelinks[e.q] : undefined;
    const found = [lang, ...LANGS.filter((l) => l !== lang)].find((l) => titles?.[l]);
    if (!found) return undefined;
    return { lang: found, url: `https://${found}.wikipedia.org/wiki/${encodeURIComponent(titles![found]!.replace(/ /g, '_'))}` };
  };
  const name = (source: string, e?: Entity) => (lang === 'ru' && e?.ru) || source;
  const person = (p: Person): Person => ({ ...p, name: name(p.name, people[p.key]), link: link(people[p.key]) });
  const work = (w: Work): Work => ({
    ...w,
    title: name(w.title, works[w.key]),
    link: link(works[w.key]),
    ...(w.date && lang === 'ru' && { date: ruDate(w.date) ?? w.date }),
    ...(w.authors && {
      authors: w.authors.map((a) => ({ ...a, name: name(a.name, people[a.key]), link: link(people[a.key]) })),
    }),
  });

  return roots.map((era) => {
    const tr = readJson<Record<string, NodeTranslation>>(programFile(lang, era.id), {});
    const walk = (n: ProgramNode): ProgramNode => {
      const own = tr[n.id]?.src === nodeSource(n) ? tr[n.id] : undefined;
      return {
        ...n,
        title: own?.title ?? n.title,
        bullets: own?.bullets ?? n.bullets,
        children: n.children.map(walk),
        ...(n.people && { people: n.people.map(person) }),
        ...(n.works && { works: n.works.map(work) }),
      };
    };
    return walk(era);
  });
}
