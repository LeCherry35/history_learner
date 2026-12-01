import { typeLabel, useLang } from '../i18n';
import type { Author, ProgramNode, WikiLink } from '../types';

interface Entry {
  /** Language-independent identity. */
  key: string;
  label: string;
  type: string;
  date?: string;
  authors?: Author[];
  link?: WikiLink;
  /** How many points of the topic mention it. */
  count: number;
}

/** A point's own entries, or for a topic the union over its points, deduped by key. */
function collect(node: ProgramNode, pick: (p: ProgramNode) => Omit<Entry, 'count'>[]): Entry[] {
  const points = node.level === 'point' ? [node] : node.children;
  const byKey = new Map<string, Entry>();
  for (const p of points) {
    for (const e of pick(p)) {
      const seen = byKey.get(e.key);
      if (seen) seen.count++;
      else byKey.set(e.key, { ...e, count: 1 });
    }
  }
  return [...byKey.values()];
}

function groupByType(entries: Entry[]): [string, Entry[]][] {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) groups.set(e.type, [...(groups.get(e.type) ?? []), e]);
  return [...groups.entries()];
}

function WikiName({ name, link }: { name: string; link?: WikiLink }) {
  const { lang, t } = useLang();
  if (!link) return <>{name}</>;
  return (
    <>
      <a href={link.url} target="_blank" rel="noopener noreferrer" title={t.wikiIn[link.lang]}>{name}</a>
      {link.lang !== lang && <sup className="wiki-lang">{link.lang}</sup>}
    </>
  );
}

function Section({ title, entries }: { title: string; entries: Entry[] }) {
  const { t } = useLang();
  if (entries.length === 0) return null;
  return (
    <section>
      <h3>
        {title} <span className="muted">({entries.length})</span>
      </h3>
      {groupByType(entries).map(([type, items]) => (
        <div key={type} className="type-group">
          <div className="type-label">{typeLabel(t, type)}</div>
          <ul className="entry-list">
            {items.map((e) => (
              <li key={e.key}>
                <WikiName name={e.label} link={e.link} />
                {e.authors && (
                  <span className="entry-author">
                    {' — '}
                    {e.authors.map((a, i) => (
                      <span key={a.key}>{i > 0 && ', '}<WikiName name={a.name} link={a.link} /></span>
                    ))}
                  </span>
                )}
                {e.date && <span className="muted"> · {e.date}</span>}
                {e.count > 1 && <span className="entry-count" title={t.inPoints(e.count)}>×{e.count}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default function PeopleWorks({ node }: { node: ProgramNode }) {
  const { t } = useLang();
  if (node.level !== 'topic' && node.level !== 'point') return null;
  const people = collect(node, (p) => (p.people ?? []).map((x) => ({ key: x.key, label: x.name, type: x.type, link: x.link })));
  const works = collect(node, (p) => (p.works ?? []).map((x) => ({ ...x, label: x.title })));
  return (
    <>
      <Section title={t.people} entries={people} />
      <Section title={t.works} entries={works} />
    </>
  );
}
