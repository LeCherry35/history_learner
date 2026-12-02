/**
 *   course.ts list                         topics of the course
 *   course.ts set <level> <file> [--dry]   replaces the topics of a level; a line of the file is "<era> <topic>", e.g. "03 1.6"
 * DB_FILE replaces the default path. Export afterwards: db.ts export.
 */
import fs from 'node:fs';
import { defaultDbFile, openDb, SOURCE, transaction } from '../server/db.ts';
import { COURSE_LEVELS, type CourseLevel } from '../src/types.ts';

const [cmd, level, listFile, ...flags] = process.argv.slice(2);
const file = process.env.DB_FILE ?? defaultDbFile;
if (!fs.existsSync(file)) throw new Error(`no database at ${file}`);
const db = openDb(file);

interface Topic {
  id: string;
  title: string;
  key: string;
}

const topics: Topic[] = db
  .prepare(
    `SELECT n.id, t.title FROM node n JOIN node_text t ON t.id = n.id AND t.lang = ?
     JOIN node p ON p.id = n.parent_id JOIN node e ON e.id = p.parent_id
     WHERE n.level = 'topic' ORDER BY e.pos, p.pos, n.pos`,
  )
  .all(SOURCE.program)
  .map((r) => {
    const { id, title } = r as { id: string; title: string };
    return { id, title, key: `${id.slice(0, 2)} ${/^\d+\.\d+/.exec(title)?.[0]}` };
  });

const print = (list: Topic[], label: (t: Topic) => string) => {
  for (const t of list) console.log(`${label(t)} ${t.id.slice(0, 2)} ${t.title} => ${t.id}`);
  const eras = [...new Set(topics.map((t) => t.id.slice(0, 2)))];
  console.log(`${list.length} of ${topics.length}; per era: ${eras.map((e) => list.filter((t) => t.id.startsWith(e)).length).join('/')}`);
};

const saved = new Map(
  db.prepare('SELECT * FROM course_topic').all().map((r) => [r.topic_id as string, r.level as string]),
);

if (cmd === 'list') {
  print(topics.filter((t) => saved.has(t.id)), (t) => saved.get(t.id)!);
} else if (cmd === 'set' && listFile && flags.every((f) => f === '--dry')) {
  if (!COURSE_LEVELS.includes(level as CourseLevel)) throw new Error(`unknown level ${level}; known: ${COURSE_LEVELS.join(', ')}`);
  const keys = fs.readFileSync(listFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const errors: string[] = [];
  const chosen = keys.flatMap((key, i) => {
    const found = topics.filter((t) => t.key === key);
    if (found.length !== 1) errors.push(`"${key}": ${found.length} topics`);
    if (keys.indexOf(key) !== i) errors.push(`"${key}": listed twice`);
    const other = found[0] && saved.get(found[0].id);
    if (other && other !== level) errors.push(`"${key}": already in level ${other}`);
    return found;
  });
  if (!keys.length) errors.push('empty list');
  if (errors.length) throw new Error(`nothing written:\n${errors.join('\n')}`);
  print(chosen, () => level);
  if (flags.length) {
    console.log('dry run, nothing written');
  } else {
    transaction(db, () => {
      db.prepare('DELETE FROM course_topic WHERE level = ?').run(level);
      const insert = db.prepare('INSERT INTO course_topic VALUES (?, ?)');
      for (const t of chosen) insert.run(t.id, level);
    });
    console.log('written');
  }
} else {
  throw new Error('usage: course.ts list | set <level> <file> [--dry]');
}
