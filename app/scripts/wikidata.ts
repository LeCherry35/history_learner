/** Wikipedia and Wikidata API access shared by the entity scripts. */

const UA = 'LearnerEntities/1.0';
export const HUMAN = 'Q5';
export const DISAMBIGUATION = 'Q4167410';
/** Items a work must not resolve to: person, year, name, family name, city. */
export const NOT_A_WORK = new Set([HUMAN, DISAMBIGUATION, 'Q577', 'Q202444', 'Q101352', 'Q515', 'Q486972']);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function call(api: string, params: Record<string, string>): Promise<any> {
  const url = `${api}?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params })}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) {
      const data = await res.json();
      if (!data.error) {
        await sleep(250);
        return data;
      }
      if (!/maxlag|too-busy|ratelimited|readonly/.test(data.error.code)) throw new Error(`${data.error.code}: ${data.error.info}`);
    } else if (res.status !== 429 && res.status < 500) {
      throw new Error(`${api}: ${res.status}`);
    }
    await sleep(Math.max(Number(res.headers.get('retry-after')) * 1000 || 0, 2000 * 2 ** attempt));
  }
  throw new Error(`${api}: gave up`);
}

export const chunks = <T,>(xs: T[], n = 50) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** English Wikipedia title → Wikidata id, following redirects. */
export async function resolveTitles(titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const batch of chunks([...new Set(titles)].filter((t) => !/[|#<>[\]{}]/.test(t)))) {
    const { query } = await call('https://en.wikipedia.org/w/api.php', {
      action: 'query', prop: 'pageprops', ppprop: 'wikibase_item', redirects: '1', titles: batch.join('|'),
    });
    const next = new Map<string, string>();
    for (const r of [...(query.normalized ?? []), ...(query.redirects ?? [])]) next.set(r.from, r.to);
    const pages = new Map<string, string | undefined>(query.pages.map((p: any) => [p.title, p.pageprops?.wikibase_item]));
    for (const title of batch) {
      let t = title;
      for (let i = 0; i < 5 && next.has(t); i++) t = next.get(t)!;
      const q = pages.get(t);
      if (q) out.set(title, q);
    }
  }
  return out;
}

export interface Item {
  id: string;
  en?: string;
  ru?: string;
  aliases: string[];
  sites: { en?: string; ru?: string };
  types: string[];
  born?: number;
  died?: number;
  creators: string[];
}

const ids = (claims: any, p: string): string[] =>
  (claims?.[p] ?? []).map((c: any) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
const year = (claims: any, p: string): number | undefined => {
  const m = claims?.[p]?.[0]?.mainsnak?.datavalue?.value?.time?.match(/^([+-]\d+)-/);
  return m ? Number(m[1]) : undefined;
};

export async function loadItems(qs: string[]): Promise<Map<string, Item>> {
  const out = new Map<string, Item>();
  for (const batch of chunks([...new Set(qs)])) {
    const { entities } = await call('https://www.wikidata.org/w/api.php', {
      action: 'wbgetentities', ids: batch.join('|'), props: 'labels|aliases|claims|sitelinks',
      languages: 'en|ru', sitefilter: 'enwiki|ruwiki',
    });
    for (const [q, e] of Object.entries<any>(entities)) {
      out.set(q, {
        id: e.id,
        en: e.labels?.en?.value,
        ru: e.labels?.ru?.value,
        aliases: (e.aliases?.en ?? []).map((a: any) => a.value),
        sites: { en: e.sitelinks?.enwiki?.title, ru: e.sitelinks?.ruwiki?.title },
        types: ids(e.claims, 'P31'),
        born: year(e.claims, 'P569'),
        died: year(e.claims, 'P570'),
        creators: ['P50', 'P170', 'P57', 'P86', 'P84'].flatMap((p) => ids(e.claims, p)),
      });
    }
  }
  return out;
}

const bare = (s: string) => s.replace(/\s*\([^()]*\)$/, '');
export const norm = (s: string) => bare(s).normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase().replace(/^the/, '');

/**
 * «Макиавелли, Никколо» → «Никколо Макиавелли»; works keep their commas.
 * One-word and regnal names keep the disambiguator: «Генрих IV (король Англии)».
 */
export function ruName(item: Item, isPerson: boolean): string | undefined {
  const full = item.sites.ru ?? item.ru ?? '';
  const title = bare(full);
  if (!isPerson) return title || undefined;
  const m = title.match(/^([^,]+), ([^,]+)$/);
  if (m) return `${m[2]} ${m[1]}`;
  return (/^\S+$|\s[IVXL]+$/.test(title) ? full : title) || undefined;
}
