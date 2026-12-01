import type { ProgramNode } from '../types';

interface Entry {
  label: string;
  type: string;
  date?: string;
  author?: string;
  /** How many points of the topic mention it. */
  count: number;
}

/** A point's own entries, or for a topic the union over its points, deduped by name/title + author. */
function collect(node: ProgramNode, pick: (p: ProgramNode) => Omit<Entry, 'count'>[]): Entry[] {
  const points = node.level === 'point' ? [node] : node.children;
  const byKey = new Map<string, Entry>();
  for (const p of points) {
    for (const e of pick(p)) {
      const key = `${e.label}|${e.author ?? ''}`;
      const seen = byKey.get(key);
      if (seen) seen.count++;
      else byKey.set(key, { ...e, count: 1 });
    }
  }
  return [...byKey.values()];
}

function groupByType(entries: Entry[]): [string, Entry[]][] {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) groups.set(e.type, [...(groups.get(e.type) ?? []), e]);
  return [...groups.entries()];
}

function Section({ title, entries }: { title: string; entries: Entry[] }) {
  if (entries.length === 0) return null;
  return (
    <section>
      <h3>
        {title} <span className="muted">({entries.length})</span>
      </h3>
      {groupByType(entries).map(([type, items]) => (
        <div key={type} className="type-group">
          <div className="type-label">{type}</div>
          <ul className="entry-list">
            {items.map((e) => (
              <li key={`${e.label}|${e.author ?? ''}`}>
                {e.label}
                {e.author && <span className="entry-author"> — {e.author}</span>}
                {e.date && <span className="muted"> · {e.date}</span>}
                {e.count > 1 && <span className="entry-count" title={`In ${e.count} points`}>×{e.count}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default function PeopleWorks({ node }: { node: ProgramNode }) {
  if (node.level !== 'topic' && node.level !== 'point') return null;
  const people = collect(node, (p) => (p.people ?? []).map((x) => ({ label: x.name, type: x.type })));
  const works = collect(node, (p) => (p.works ?? []).map((x) => ({ label: x.title, type: x.type, date: x.date, author: x.author })));
  return (
    <>
      <Section title="People" entries={people} />
      <Section title="Works" entries={works} />
    </>
  );
}
