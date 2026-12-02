/**
 * Adds or updates films in the database.
 *   films.ts push <films.json> [--ratings <title.ratings.tsv.gz> <YYYY-MM-DD>] [--dry]
 * The file is an array; a film is identified by its Wikidata id:
 *   { q, kind, genre, year, yearEnd?, original, accuracy?, workId?,
 *     ru: { title, director, description, note? }, en: { … },
 *     sources: [[url, what]], nodes: [id, …],   the first node is the main one; ids without the era prefix `03_Middle_Ages/` are fine
 *     people?: { depicted?, director?, other? }, works?: { adaptation?, depicted?, source? },
 *     facts?, questions?, items? }
 * IMDb ids come from Wikidata (P345), or from `imdb` when Wikidata has none; ratings from the official IMDb dataset.
 * Everything is written in one transaction, nothing if anything is wrong. Links and sources are replaced;
 * a `checked` text is never overwritten (reported as KEPT); new and changed texts are `draft`.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { defaultDbFile, openDb, SOURCE, TEXT_COLUMNS, transaction } from '../server/db.ts';
import { LANGS } from '../src/types.ts';
import { call, chunks, loadItems } from './wikidata.ts';

type Row = Record<string, any>;
const argv = process.argv.slice(2);
const dry = argv.includes('--dry');
const at = argv.indexOf('--ratings');
const [ratingsFile, ratingsDate] = at < 0 ? [] : [argv[at + 1], argv[at + 2]];
const [cmd, file] = argv;
if (cmd !== 'push' || !file || (at >= 0 && !/^\d{4}-\d\d-\d\d$/.test(ratingsDate ?? ''))) throw new Error('usage: films.ts push <films.json> [--ratings <file.tsv.gz> <YYYY-MM-DD>] [--dry]');
const dbFile = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(dbFile)) throw new Error(`no database at ${dbFile}`);
const films = JSON.parse(fs.readFileSync(file, 'utf8')) as Row[];
const db = openDb(dbFile);
const all = (sql: string, ...a: (string | number | null)[]) => db.prepare(sql).all(...a) as Row[];
const errors: string[] = [];
const need = (ok: unknown, message: string) => void (ok || errors.push(message));

const exists = (table: string) => new Set(all(`SELECT id FROM ${table}`).map((r) => r.id as string));
const known = { node: exists('node'), person: exists('person'), work: exists('work'), fact: exists('fact'), question: exists('question'), item: exists('match_item') };
const nodeId = (id: string) => (known.node.has(id) ? id : `03_Middle_Ages/${id}`);
const KINDS = ['film', 'miniseries', 'series'];
const GENRES = ['historical', 'legend', 'adaptation'];
const ROLES = ['depicted', 'director', 'other'];
const RELATIONS = ['adaptation', 'depicted', 'source'];
const CYRILLIC = /[а-яё]/i;
const text = (t: Row, c: string) => (c === 'accuracy_note' ? t.note : t[c]) ?? null;
const COLUMNS = TEXT_COLUMNS.film_text;
const unique = (xs: string[] | undefined, where: string) => need(new Set(xs).size === (xs ?? []).length, `${where}: repeated id`);

const seen = new Set<string>();
for (const f of films) {
  const where = `${f.q} ${f.en?.title}`;
  need(/^Q\d+$/.test(f.q ?? ''), `${where}: q`);
  need(!seen.has(f.q), `${where}: twice in the file`);
  seen.add(f.q);
  need(KINDS.includes(f.kind), `${where}: kind`);
  need(GENRES.includes(f.genre), `${where}: genre`);
  need(Number.isInteger(f.year) && (!f.yearEnd || f.yearEnd >= f.year), `${where}: year`);
  need(f.original?.trim(), `${where}: original`);
  need(f.accuracy === undefined || (Number.isInteger(f.accuracy) && f.accuracy >= 1 && f.accuracy <= 5 && f.genre === 'historical'), `${where}: accuracy`);
  for (const l of LANGS) {
    const t = f[l] ?? {};
    for (const c of ['title', 'director', 'description']) need(t[c]?.trim(), `${where}: ${l}.${c}`);
    need(!t.note === (f.accuracy === undefined), `${where}: ${l}.note goes with accuracy`);
    if (l === 'en') need(!CYRILLIC.test(JSON.stringify(t)), `${where}: Cyrillic in en`);
    else need(CYRILLIC.test(t.description ?? ''), `${where}: ru.description is not Russian`);
  }
  need(f.sources?.length, `${where}: no source`);
  for (const [url, what] of f.sources ?? []) need(/^https:\/\//.test(url) && what?.trim(), `${where}: source ${url}`);
  need(f.nodes?.length, `${where}: no node`);
  unique(f.nodes, where);
  for (const id of f.nodes ?? []) need(known.node.has(nodeId(id)), `${where}: node ${id}`);
  for (const [section, keys, table] of [['people', ROLES, 'person'], ['works', RELATIONS, 'work']] as const) {
    for (const [k, ids] of Object.entries(f[section] ?? {}) as [string, string[]][]) {
      need((keys as readonly string[]).includes(k), `${where}: ${section}.${k}?`);
      unique(ids, where);
      for (const id of ids) need(known[table].has(id), `${where}: ${table} ${id}`);
    }
  }
  for (const [section, table] of [['facts', 'fact'], ['questions', 'question'], ['items', 'item']] as const) {
    unique(f[section], where);
    for (const id of f[section] ?? []) need(known[table].has(id), `${where}: ${table} ${id}`);
  }
  need(!f.workId || known.work.has(f.workId), `${where}: workId`);
}

const items = await loadItems(films.map((f) => f.q));
const imdb = new Map<string, string>();
for (const batch of chunks(films.map((f) => f.q as string))) {
  const { entities } = await call('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', ids: batch.join('|'), props: 'claims' });
  for (const q of batch) {
    const values = (entities[q]?.claims?.P345 ?? []).map((c: any) => c.mainsnak?.datavalue?.value).filter((v: any) => /^tt\d+$/.test(v));
    if (values[0]) imdb.set(q, values[0]);
  }
}
const ratings = new Map<string, [number, number]>();
if (ratingsFile) {
  const wanted = new Set(films.map((f) => imdb.get(f.q) ?? f.imdb));
  for (const line of zlib.gunzipSync(fs.readFileSync(ratingsFile)).toString('utf8').split('\n')) {
    const [id, rating, votes] = line.split('\t');
    if (wanted.has(id)) ratings.set(id, [Number(rating), Number(votes)]);
  }
}
for (const f of films) {
  const item = items.get(f.q);
  need(item?.id === f.q, `${f.q} ${f.en?.title}: no such item, or a redirect`);
  f.imdb = imdb.get(f.q) ?? f.imdb;
  if (f.imdb === undefined) errors.push(`${f.q} ${f.en?.title}: no IMDb id in Wikidata; set "imdb"`);
  else if (ratingsFile && !ratings.has(f.imdb)) console.log(`NO RATING ${f.imdb} ${f.en?.title}`);
}
const ids = films.map((f) => f.imdb).filter(Boolean);
need(new Set(ids).size === ids.length, 'the same IMDb id twice');

if (errors.length) {
  console.log(errors.join('\n'));
  console.log(`${errors.length} errors, nothing written`);
  process.exitCode = 1;
} else if (!dry) {
  const kept: string[] = [];
  transaction(db, () => {
    const free = () => `fm${Math.max(0, ...all('SELECT id FROM film').map((r) => Number(r.id.slice(2)))) + 1}`;
    for (const f of films) {
      const old = all('SELECT * FROM film WHERE qid = ?', f.q)[0];
      const id: string = old?.id ?? free();
      const [rating, votes] = ratings.get(f.imdb) ?? [old?.imdb_rating ?? null, old?.imdb_votes ?? null];
      const date = ratings.has(f.imdb) ? ratingsDate! : (old?.imdb_date ?? null);
      const row = [f.imdb, f.kind, f.genre, f.year, f.yearEnd ?? null, f.original, rating, votes, date, f.accuracy ?? null, f.workId ?? null];
      const cols = ['imdb_id', 'kind', 'genre', 'year', 'year_end', 'original_title', 'imdb_rating', 'imdb_votes', 'imdb_date', 'accuracy', 'work_id'];
      if (old) db.prepare(`UPDATE film SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...row, id);
      else db.prepare(`INSERT INTO film (id, qid, qid_checked, ${cols.join(', ')}) VALUES (?, ?, 1, ${cols.map(() => '?').join(', ')})`).run(id, f.q, ...row);

      let sourceRev = 0;
      for (const lang of [SOURCE.content, ...LANGS.filter((l) => l !== SOURCE.content)]) {
        const now = all('SELECT * FROM film_text WHERE id = ? AND lang = ?', id, lang)[0];
        const next = COLUMNS.map((c) => text(f[lang], c));
        const same = now && COLUMNS.every((c, i) => now[c] === next[i]);
        const src = lang === SOURCE.content ? null : sourceRev;
        if (now?.status === 'checked') {
          if (!same) kept.push(`KEPT ${id} ${lang} ${now.title}`);
        } else if (!now) {
          db.prepare(`INSERT INTO film_text (id, lang, ${COLUMNS.join(', ')}, src_rev) VALUES (?, ?, ${COLUMNS.map(() => '?').join(', ')}, ?)`).run(id, lang, ...next, src);
        } else if (!same || now.src_rev !== src) {
          db.prepare(`UPDATE film_text SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')}, rev = rev + ?, src_rev = ? WHERE id = ? AND lang = ?`).run(...next, same ? 0 : 1, src, id, lang);
        }
        if (lang === SOURCE.content) sourceRev = all('SELECT rev FROM film_text WHERE id = ? AND lang = ?', id, lang)[0].rev;
      }

      for (const t of ['film_source', 'film_node', 'film_person', 'film_work', 'film_fact', 'film_question', 'film_match_item']) db.prepare(`DELETE FROM ${t} WHERE film_id = ?`).run(id);
      (f.sources as [string, string][]).forEach(([url, what], pos) => db.prepare('INSERT INTO film_source VALUES (?, ?, ?, ?)').run(id, pos, url, what));
      (f.nodes as string[]).forEach((n, pos) => db.prepare('INSERT INTO film_node VALUES (?, ?, ?)').run(id, nodeId(n), pos ? 0 : 1));
      for (const [role, xs] of Object.entries(f.people ?? {}) as [string, string[]][]) for (const x of xs) db.prepare('INSERT INTO film_person VALUES (?, ?, ?)').run(id, x, role);
      for (const [relation, xs] of Object.entries(f.works ?? {}) as [string, string[]][]) for (const x of xs) db.prepare('INSERT INTO film_work VALUES (?, ?, ?)').run(id, x, relation);
      for (const [section, table] of [['facts', 'film_fact'], ['questions', 'film_question'], ['items', 'film_match_item']] as const) {
        for (const x of f[section] ?? []) db.prepare(`INSERT INTO ${table} VALUES (?, ?)`).run(id, x);
      }
      const item = items.get(f.q)!;
      db.prepare('DELETE FROM wiki_link WHERE qid = ?').run(f.q);
      for (const l of LANGS) if (item.sites[l]) db.prepare('INSERT INTO wiki_link VALUES (?, ?, ?)').run(f.q, l, item.sites[l]!);
    }
  });
  kept.forEach((k) => console.log(k));
}
if (!errors.length) {
  // To compare each title with what the id really is.
  for (const f of films) console.log(`${f.q} ${f.ru.title} / ${f.en.title} (${f.year}) => ${items.get(f.q)!.en} / ${items.get(f.q)!.sites.ru ?? '-'} ${f.imdb} ${ratings.get(f.imdb)?.[0] ?? '-'}`);
  console.log(`${dry ? 'valid, not written' : 'written'}: ${films.length} films`);
}
