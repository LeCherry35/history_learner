/**
 * Review and translation of one topic in the database.
 *   topic.ts pull <topicId> <pull.json>                  everything to review, with Wikidata candidates
 *   topic.ts push <topicId> <pull.json> <answer.json> [--dry] [--partial]
 * --partial: items absent from the answer are left as they are (corrections in a checked topic).
 * Answer, all by id from the pull file; `src` (corrected source) is optional everywhere:
 *   nodes:     { id: { title, bullets?, intro?, src?: { title?, bullets?, intro? } } }
 *   people:    { id: { q: "Q…" | null, ru, src?: { name } } }
 *   works:     { id: { q: "Q…" | null, ru, src?: { title } } }
 *   mentions:  { "nodeId#pos": { date?: string | null, type? } }     works of a point
 *   questions: { id: { q, options, explain, src?: { q?, options?, explain? }, answer? } }
 *   rounds:    { id: { title, hint?, src? } }, items: { id: { text, src? } }, facts: { id: { text, src? } }
 * Everything is written in one transaction as `checked`; nothing is written if a text changed since the pull.
 * A person or work already checked is left as is; a different answer for it is reported as KEPT.
 */
import fs from 'node:fs';
import { defaultDbFile, openDb, SOURCE, TEXT_COLUMNS, transaction } from '../server/db.ts';
import { ruDate } from '../server/i18n.ts';
import { isKind } from '../src/testMix.ts';
import { call, DISAMBIGUATION, loadItems, NOT_A_WORK, resolveTitles, type Item } from './wikidata.ts';

const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith('--'));
const unknown = flags.find((f) => f !== '--dry' && f !== '--partial');
if (unknown) throw new Error(`unknown flag ${unknown}`);
const [dry, partial] = [flags.includes('--dry'), flags.includes('--partial')];
const [cmd, topicId, pullFile, answerFile] = argv.filter((a) => !a.startsWith('--'));
if (!pullFile || (cmd !== 'pull' && !(cmd === 'push' && answerFile))) throw new Error('usage: topic.ts pull <topicId> <pull.json> | push <topicId> <pull.json> <answer.json> [--dry] [--partial]');
const dbFile = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(dbFile)) throw new Error(`no database at ${dbFile}`);
const db = openDb(dbFile);
type Row = Record<string, any>;
const all = (sql: string, ...a: (string | number)[]) => db.prepare(sql).all(...a) as Row[];
if (!all("SELECT id FROM node WHERE id = ? AND level = 'topic'", topicId).length) throw new Error(`no topic ${topicId}`);

/** Answer section → entity table, its source and target languages. */
const SECTIONS = {
  nodes: ['node', SOURCE.program, 'ru'],
  people: ['person', SOURCE.program, 'ru'],
  works: ['work', SOURCE.program, 'ru'],
  questions: ['question', SOURCE.content, 'en'],
  rounds: ['match_round', SOURCE.content, 'en'],
  items: ['match_item', SOURCE.content, 'en'],
  facts: ['fact', SOURCE.content, 'en'],
} as const;
type Section = keyof typeof SECTIONS;
const JSON_COLUMNS = ['options', 'bullets'];
/** A city may be listed as a work (Madinat al-Zahra); only the automatic pass must avoid them. */
const SETTLEMENT = new Set(['Q515', 'Q486972']);
const CYRILLIC =/[а-яё]/i;

const nodeIds = all("SELECT id FROM node WHERE id = ? OR parent_id = ? ORDER BY parent_id = ? , pos", topicId, topicId, topicId).map((r) => r.id as string);
const inNodes = `(${nodeIds.map(() => '?').join(', ')})`;
const mentions = {
  people: all(`SELECT * FROM node_person WHERE node_id IN ${inNodes} ORDER BY node_id, pos`, ...nodeIds),
  works: all(`SELECT * FROM node_work WHERE node_id IN ${inNodes} ORDER BY node_id, pos`, ...nodeIds),
};
const workIds = [...new Set(mentions.works.map((r) => r.work_id as string))];
const authors = all('SELECT * FROM work_author ORDER BY work_id, pos').filter((r) => workIds.includes(r.work_id));
const idsOf: Record<Section, string[]> = {
  nodes: nodeIds,
  people: [...new Set([...mentions.people.map((r) => r.person_id), ...authors.map((r) => r.person_id)])],
  works: workIds,
  questions: all('SELECT id FROM question WHERE topic_id = ? ORDER BY pos', topicId).map((r) => r.id),
  rounds: all('SELECT id FROM match_round WHERE topic_id = ? ORDER BY pos', topicId).map((r) => r.id),
  items: all('SELECT i.id FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE r.topic_id = ? ORDER BY r.pos, i.slot_id IS NOT NULL, i.slot_id, i.pos', topicId).map((r) => r.id),
  facts: all("SELECT id FROM fact WHERE topic_id = ? ORDER BY level = 'advanced', pos", topicId).map((r) => r.id),
};
const textRow = (s: Section, id: string, lang: string) => all(`SELECT * FROM ${SECTIONS[s][0]}_text WHERE id = ? AND lang = ?`, id, lang)[0];
const columns = (s: Section) => TEXT_COLUMNS[`${SECTIONS[s][0]}_text`];
const view = (s: Section, row: Row) =>
  Object.fromEntries(columns(s).filter((c) => row[c] !== null).map((c) => [c, JSON_COLUMNS.includes(c) ? JSON.parse(row[c]) : row[c]]));
const roundKind = new Map(all('SELECT id, kind FROM match_round WHERE topic_id = ?', topicId).map((r) => [r.id, r.kind]));

/** Revisions the review is based on. */
const revs = () => {
  const out: Record<string, string> = {};
  for (const s of Object.keys(SECTIONS) as Section[]) {
    for (const id of idsOf[s]) {
      const [, src, target] = SECTIONS[s];
      out[id] = `${textRow(s, id, src).rev}/${textRow(s, id, target)?.rev ?? 0}`;
    }
  }
  return out;
};

async function pull() {
  const entity = (s: 'people' | 'works') =>
    idsOf[s].map((id) => {
      const [table, src] = SECTIONS[s];
      const e = all(`SELECT * FROM ${table} WHERE id = ?`, id)[0];
      return { id, name: textRow(s, id, src)[columns(s)[0]] as string, ru: textRow(s, id, 'ru')?.[columns(s)[0]], qid: e.qid as string | null, checked: !!e.qid_checked };
    });
  const lists = { people: entity('people'), works: entity('works') };
  const every = [...lists.people, ...lists.works];
  const found = await resolveTitles(every.filter((e) => !e.checked && !e.qid).map((e) => e.name));
  const items = await loadItems([...found.values(), ...every.flatMap((e) => (!e.checked && e.qid ? [e.qid] : []))]);
  const brief = (i: Item) => ({ q: i.id, en: i.en, ruArticle: i.sites.ru, years: i.born || i.died ? `${i.born ?? '?'}..${i.died ?? '?'}` : undefined });
  const describe = async (e: (typeof every)[number]) => {
    if (e.checked) return e;
    const item = items.get(e.qid ?? found.get(e.name) ?? '');
    if (item) return { ...e, [e.qid ? 'auto' : 'article']: brief(item) };
    const { search } = await call('https://www.wikidata.org/w/api.php', { action: 'wbsearchentities', search: e.name, language: 'en', limit: '4' });
    return { ...e, candidates: search.map((s: any) => ({ q: s.id, en: s.label, about: s.description })) };
  };
  const simple = (s: Section, extra: (id: string) => object = () => ({})) =>
    idsOf[s].map((id) => ({ id, ...extra(id), ...view(s, textRow(s, id, SECTIONS[s][1])), ...(textRow(s, id, SECTIONS[s][2]) && { draft: view(s, textRow(s, id, SECTIONS[s][2])) }) }));
  const out: Record<string, unknown> = { revs: revs(), nodes: simple('nodes') };
  for (const s of ['people', 'works'] as const) {
    const list: object[] = [];
    for (const e of lists[s]) {
      const where =
        s === 'people'
          ? mentions.people.filter((m) => m.person_id === e.id).map((m) => `${m.node_id.slice(topicId.length)}#${m.pos} ${m.type}`)
          : mentions.works.filter((m) => m.work_id === e.id).map((m) => `${m.node_id}#${m.pos} ${m.type}, ${m.date ?? '-'}`);
      const by = s === 'works' ? authors.filter((a) => a.work_id === e.id).map((a) => a.person_id) : [];
      list.push({ ...(await describe(e)), where, ...(by.length && { by }) });
    }
    out[s] = list;
  }
  const one = (sql: string, id: string) => all(sql, id)[0];
  out.questions = simple('questions', (id) => one('SELECT level, answer FROM question WHERE id = ?', id));
  out.rounds = simple('rounds', (id) => ({ kind: roundKind.get(id), translate: !isKind(roundKind.get(id)) }));
  out.items = simple('items', (id) => one('SELECT round_id, slot_id, wiki FROM match_item WHERE id = ?', id));
  out.facts = simple('facts', (id) => one('SELECT level FROM fact WHERE id = ?', id));
  const lines = (v: unknown) => (Array.isArray(v) ? `[\n${v.map((x) => '  ' + JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v));
  fs.writeFileSync(pullFile, `{\n${Object.entries(out).map(([k, v]) => `"${k}": ${lines(v)}`).join(',\n')}\n}\n`);
  console.log(Object.entries(idsOf).map(([s, ids]) => `${s} ${ids.length}`).join(', '));
}

async function push() {
  const base = JSON.parse(fs.readFileSync(pullFile, 'utf8')).revs as Record<string, string>;
  const answer = JSON.parse(fs.readFileSync(answerFile, 'utf8')) as Record<string, Record<string, Row>>;
  const errors: string[] = [];
  const known = [...Object.keys(SECTIONS), 'mentions'];
  for (const s of Object.keys(answer)) if (!known.includes(s)) errors.push(`unknown section ${s}`);

  interface Write { s: Section; id: string; src: Row; changed: boolean; target: Row; q?: string | null; answer?: number }
  const writes: Write[] = [];
  const kept: string[] = [];
  /** Items a partial answer leaves out; they still take part in the checks across the test. */
  const rest: Pick<Write, 's' | 'id' | 'src' | 'target'>[] = [];
  for (const s of Object.keys(SECTIONS) as Section[]) {
    const [table, srcLang] = SECTIONS[s];
    const cols = columns(s);
    for (const id of Object.keys(answer[s] ?? {})) if (!idsOf[s].includes(id)) errors.push(`${s} ${id}: not in the topic`);
    for (const id of idsOf[s]) {
      const where = `${s} ${id}`;
      const old = view(s, textRow(s, id, srcLang));
      const isEntity = s === 'people' || s === 'works';
      let given = answer[s]?.[id];
      if (isEntity && all(`SELECT qid_checked c FROM ${table} WHERE id = ?`, id)[0].c) {
        const now = all(`SELECT e.qid, t.${cols[0]} ru FROM ${table} e LEFT JOIN ${table}_text t ON t.id = e.id AND t.lang = 'ru' WHERE e.id = ?`, id)[0];
        if (given && (given.q !== now.qid || given.ru !== now.ru || given.src)) kept.push(`KEPT ${where} "${old[cols[0]]}": database ${now.qid} ${now.ru}, answer ${given.q} ${given.ru}`);
        continue;
      }
      if (s === 'rounds' && isKind(roundKind.get(id)) && !given) continue; // title and hint come from the UI dictionary
      if (!given && partial) {
        const current = textRow(s, id, srcLang);
        const translated = textRow(s, id, SECTIONS[s][2]);
        if (translated && translated.src_rev === current.rev) rest.push({ s, id, src: old, target: view(s, translated) });
        continue;
      }
      // Years and other texts without Cyrillic are the same in English.
      if (!given && (s === 'items' || s === 'facts') && !CYRILLIC.test(old.text)) given = { text: old.text };
      if (!given) { errors.push(`${where}: missing`); continue; }
      for (const k of Object.keys(given.src ?? {})) if (!cols.includes(k)) errors.push(`${where}: src.${k}?`);
      const src: Row = { ...old, ...given.src };
      const target: Row = isEntity ? { [cols[0]]: given.ru } : Object.fromEntries(cols.map((c) => [c, given![c]]));
      if (s === 'nodes') target.bullets ??= [];
      for (const c of cols) {
        const [a, b] = [src[c], target[c]];
        if (JSON_COLUMNS.includes(c)) {
          if (!Array.isArray(b) || b.length !== a.length || b.some((x) => typeof x !== 'string' || !x.trim())) errors.push(`${where}: ${c} must be ${a.length} strings`);
        } else if (a ? typeof b !== 'string' || !b.trim() : b) errors.push(`${where}: ${c} ${a ? 'missing' : 'has no source'}`);
        const text = JSON.stringify(b ?? '');
        if (srcLang === 'ru' && CYRILLIC.test(text)) errors.push(`${where}: Cyrillic in ${c}`);
        if (srcLang === 'ru' && !/^[\d\s–.,-]*$/.test(String(a ?? '')) && s !== 'items' && given.src?.[c] && !CYRILLIC.test(JSON.stringify(a))) errors.push(`${where}: src.${c} is not Russian`);
      }
      if (s === 'questions') {
        for (const o of [src.options, target.options]) if (Array.isArray(o) && new Set(o).size !== o.length) errors.push(`${where}: same options`);
        if (given.answer !== undefined && !src.options[given.answer]) errors.push(`${where}: no option ${given.answer}`);
      }
      if (isEntity && !(given.q === null || /^Q\d+$/.test(given.q))) errors.push(`${where}: q must be Q… or null`);
      const changed = JSON.stringify(src) !== JSON.stringify(old);
      writes.push({ s, id, src, changed, target, ...(isEntity && { q: given.q }), ...(given.answer !== undefined && { answer: given.answer }) });
    }
  }

  // One string has one translation per test, and cards and slot labels are unique within a round.
  const dict = new Map<string, string>();
  const once = (a: string | undefined, b: string | undefined, where: string) => {
    if (!a || !b) return;
    if (dict.has(a) && dict.get(a) !== b) errors.push(`${where}: "${a}" is also translated as "${dict.get(a)}"`);
    dict.set(a, b);
  };
  const itemRows = new Map(all('SELECT i.* FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE r.topic_id = ?', topicId).map((r) => [r.id, r]));
  const seen = new Set<string>();
  for (const w of [...rest, ...writes]) {
    if (w.s === 'questions' && Array.isArray(w.target.options)) {
      once(w.src.q, w.target.q, w.id);
      w.src.options.forEach((o: string, i: number) => once(o, w.target.options[i], w.id));
    }
    if (w.s !== 'items') continue;
    once(w.src.text, w.target.text, w.id);
    const i = itemRows.get(w.id)!;
    for (const t of [`ru ${w.src.text}`, `en ${w.target.text}`]) {
      const key = `${i.round_id} ${i.slot_id ? 'card' : 'slot'} ${t}`;
      if (seen.has(key)) errors.push(`items ${w.id}: "${t}" twice in ${i.round_id}`);
      seen.add(key);
    }
  }
  for (const [key, m] of Object.entries(answer.mentions ?? {})) {
    if (!mentions.works.some((r) => `${r.node_id}#${r.pos}` === key)) errors.push(`mentions ${key}: not in the topic`);
    if (m.date && ruDate(m.date) === null) errors.push(`mentions ${key}: date "${m.date}" has an unknown form`);
  }

  const items = await loadItems(writes.flatMap((w) => (w.q ? [w.q] : [])));
  for (const w of writes) {
    if (!w.q) continue;
    const item = items.get(w.q);
    if (!item?.id) errors.push(`${w.s} ${w.id}: ${w.q} does not exist`);
    else if (item.id !== w.q) errors.push(`${w.s} ${w.id}: ${w.q} redirects to ${item.id}`);
    else if (item.types.includes(DISAMBIGUATION)) errors.push(`${w.s} ${w.id}: ${w.q} is a disambiguation page`);
    else if (w.s === 'works' && item.types.some((t) => NOT_A_WORK.has(t) && !SETTLEMENT.has(t))) errors.push(`${w.s} ${w.id}: ${w.q} (${item.en}) is not a work`);
  }
  const byQ = new Map<string, string>();
  for (const w of writes) {
    if (!w.q) continue;
    if (byQ.has(w.q)) console.log(`SAME ${w.q}: ${byQ.get(w.q)} and ${w.id}`);
    byQ.set(w.q, w.id);
  }
  if (errors.length) {
    console.log(errors.join('\n'));
    console.log(`${errors.length} errors, nothing written`);
    process.exitCode = 1;
    return;
  }

  if (!dry) {
    transaction(db, () => {
      // Shared people may have been checked by a parallel push while Wikidata was being asked.
      for (const [id, rev] of Object.entries(revs())) {
        if (base[id] !== rev && writes.some((w) => w.id === id)) throw new Error(`${id} changed since the pull (${base[id]} → ${rev}); pull again`);
      }
      for (const w of writes) {
        const [table, srcLang, lang] = SECTIONS[w.s];
        const cols = columns(w.s);
        const value = (row: Row, c: string) => (JSON_COLUMNS.includes(c) ? JSON.stringify(row[c]) : (row[c] ?? null));
        const set = cols.map((c) => `${c} = ?`).join(', ');
        db.prepare(`UPDATE ${table}_text SET ${set}, status = 'checked', rev = rev + ? WHERE id = ? AND lang = ?`).run(...cols.map((c) => value(w.src, c)), w.changed ? 1 : 0, w.id, srcLang);
        const rev = textRow(w.s, w.id, srcLang).rev as number;
        db.prepare(
          `INSERT INTO ${table}_text (id, lang, ${cols.join(', ')}, status, rev, src_rev) VALUES (?, ?, ${cols.map(() => '?').join(', ')}, 'checked', 1, ?)
           ON CONFLICT (id, lang) DO UPDATE SET ${set}, status = 'checked', rev = rev + 1, src_rev = excluded.src_rev`,
        ).run(w.id, lang, ...cols.map((c) => value(w.target, c)), rev, ...cols.map((c) => value(w.target, c)));
        if (w.q !== undefined) db.prepare(`UPDATE ${table} SET qid = ?, qid_checked = 1 WHERE id = ?`).run(w.q, w.id);
        if (w.answer !== undefined) db.prepare('UPDATE question SET answer = ? WHERE id = ?').run(w.answer, w.id);
        const item = w.q ? items.get(w.q) : undefined;
        if (item) {
          db.prepare('DELETE FROM wiki_link WHERE qid = ?').run(item.id);
          for (const l of ['en', 'ru'] as const) if (item.sites[l]) db.prepare('INSERT INTO wiki_link VALUES (?, ?, ?)').run(item.id, l, item.sites[l]!);
        }
      }
      for (const [key, m] of Object.entries(answer.mentions ?? {})) {
        const at = key.lastIndexOf('#');
        const [node, pos] = [key.slice(0, at), Number(key.slice(at + 1))];
        if (m.date !== undefined) db.prepare('UPDATE node_work SET date = ? WHERE node_id = ? AND pos = ?').run(m.date, node, pos);
        if (m.type !== undefined) db.prepare('UPDATE node_work SET type = ? WHERE node_id = ? AND pos = ?').run(m.type, node, pos);
      }
    });
  }
  // For the author of the answer to compare each name with what the id really is.
  for (const w of writes) {
    if (w.q === undefined) continue;
    const item = w.q ? items.get(w.q) : undefined;
    console.log(`${w.id} ${w.src.name ?? w.src.title} / ${w.target.name ?? w.target.title} => ${w.q ?? 'null'} ${item ? `${item.en} / ${item.sites.ru ?? '-'} ${item.born ?? ''}..${item.died ?? ''}` : ''}`);
  }
  for (const w of writes) if (w.changed) console.log(`SOURCE ${w.s} ${w.id}`);
  kept.forEach((k) => console.log(k));
  console.log(`${dry ?'valid, not written' : 'written'}: ${(Object.keys(SECTIONS) as Section[]).map((s) => `${s} ${writes.filter((w) => w.s === s).length}`).join(', ')}`);
}

await (cmd === 'pull' ? pull() : push());
