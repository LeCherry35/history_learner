import fs from 'node:fs';
import path from 'node:path';
import type { ProgramNode } from '../src/types.ts';

/** Heading text without its leading section number ("3.14. Gothic" -> "Gothic"). */
function stripNumber(text: string): string {
  return text.replace(/^\d+(\.\d+)*\.?\s+/, '').trim();
}

/** Slug from the heading without number and trailing date range, so date fixes don't orphan progress. */
function slugify(text: string, maxLength = 80): string {
  return stripNumber(text)
    .replace(/\s*\([^()]*\)\s*$/, '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // drop diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, maxLength)
    .replace(/^-+|-+$/g, '');
}

/**
 * "A (t1, d); B (t2)" -> [{ name: "A", tag: ["t1", "d"] }, { name: "B", tag: ["t2"] }]; the tag is the last (...) group.
 * Work tags are "type[, date][, by Author]".
 */
function parseEntries(text: string): { name: string; tag: string[] }[] {
  return text
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.*?)\s*\(([^()]*)\)$/);
      return m
        ? { name: m[1].trim(), tag: m[2].split(/,(?!\d{3}\b)/).map((t) => t.trim()).filter(Boolean) }
        : { name: s, tag: [] };
    });
}

function parseFile(folder: string, markdown: string): ProgramNode {
  const used = new Set<string>();
  const makeId = (prefix: string, slug: string) => {
    const base = `${prefix}/${slug || 'section'}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };
  const node = (title: string, level: ProgramNode['level'], id: string): ProgramNode => ({
    id,
    title,
    level,
    children: [],
    bullets: [],
  });

  const era = node(folder, 'era', folder);
  let period: ProgramNode | null = null;
  let topic: ProgramNode | null = null;
  let point: ProgramNode | null = null;

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^###\s+(.*)$/))) {
      topic = node(m[1].trim(), 'topic', makeId(folder, slugify(m[1])));
      point = null;
      (period ?? era).children.push(topic);
    } else if ((m = line.match(/^##\s+(.*)$/))) {
      period = node(m[1].trim(), 'period', makeId(folder, slugify(m[1])));
      topic = point = null;
      era.children.push(period);
    } else if ((m = line.match(/^#\s+(.*)$/))) {
      era.title = m[1].trim();
    } else if ((m = line.match(/^(\s*)[-*]\s+(.*)$/))) {
      const nested = m[1].length > 0;
      const text = m[2].trim();
      if (topic && !nested) {
        point = node(text, 'point', makeId(topic.id, slugify(text, 60)));
        topic.children.push(point);
      } else if (topic && point) {
        const list = text.match(/^(People|Works):\s*(.*)$/);
        if (list?.[1] === 'People') {
          point.people = parseEntries(list[2]).map(({ name, tag }) => ({ key: name, name, type: tag[0] ?? 'other' }));
        } else if (list) {
          point.works = parseEntries(list[2]).map(({ name, tag }) => {
            const rest = tag.slice(1);
            // The author goes last and may contain commas ("by Charles V, Holy Roman Emperor").
            const at = rest.findIndex((t) => t.startsWith('by '));
            const by = at < 0 ? '' : rest.slice(at).join(', ').slice(3).trim();
            const date = (at < 0 ? rest : rest.slice(0, at)).join(', ');
            return {
              key: by ? `${name}|${by}` : name,
              title: name,
              type: tag[0] ?? 'other',
              ...(date && { date }),
              ...(by && { authors: by.split(' & ').map((a) => ({ key: a.trim(), name: a.trim() })) }),
            };
          });
        } else {
          point.bullets.push(text);
        }
      } else {
        (period ?? era).bullets.push(text);
      }
    } else if (line.trim() && !/^-{3,}$/.test(line)) {
      const owner = topic ?? period ?? era;
      owner.intro = owner.intro ? `${owner.intro}\n\n${line.trim()}` : line.trim();
    }
  }
  return era;
}

export function parseProgram(programDir: string): ProgramNode[] {
  if (!fs.existsSync(programDir)) return [];
  return fs
    .readdirSync(programDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
    .flatMap((folder) => {
      const file = path.join(programDir, folder, 'program.md');
      if (!fs.existsSync(file)) return [];
      return [parseFile(folder, fs.readFileSync(file, 'utf8'))];
    });
}

export interface IndexedNode {
  node: ProgramNode;
  parent: ProgramNode | null;
}

export function indexProgram(roots: ProgramNode[]): Map<string, IndexedNode> {
  const map = new Map<string, IndexedNode>();
  const walk = (node: ProgramNode, parent: ProgramNode | null) => {
    map.set(node.id, { node, parent });
    node.children.forEach((c) => walk(c, node));
  };
  roots.forEach((r) => walk(r, null));
  return map;
}
