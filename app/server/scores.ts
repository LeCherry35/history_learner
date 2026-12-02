import type { DatabaseSync } from 'node:sqlite';
import type { Answer, PointStats, Scores, TestLevel } from '../src/types.ts';
import { PROGRESS } from '../src/progress/config.ts';
import { transaction } from './db.ts';

/** Points for a right answer; a match card counts as an easy question. */
const RIGHT: Record<TestLevel | 'card', number> = PROGRESS.points.right;
const WRONG = PROGRESS.points.wrong;

export const loadScores = (db: DatabaseSync): Scores =>
  Object.fromEntries(
    db.prepare('SELECT topic_id, SUM(points) AS points FROM answer GROUP BY topic_id').all().map((r) => [r.topic_id, r.points]),
  );

/**
 * Answers per point: questions through `question_point`, cards through the points of their slot.
 * An item of k points gives each 1/k of its answer points, so the points of a topic sum to its score.
 */
export const pointStats = (db: DatabaseSync): PointStats =>
  Object.fromEntries(
    db
      .prepare(
        `WITH tied (item_id, point_id, k) AS (
          SELECT question_id, point_id, COUNT(*) OVER (PARTITION BY question_id) FROM question_point
          UNION ALL
          SELECT c.id, p.point_id, COUNT(*) OVER (PARTITION BY c.id)
          FROM match_item_point p JOIN match_item c ON c.slot_id = p.item_id
        )
        SELECT t.point_id,
          COUNT(DISTINCT t.item_id) AS total,
          COUNT(DISTINCT CASE WHEN a.correct = 1 THEN t.item_id END) AS solved,
          COALESCE(SUM(a.points * 1.0 / t.k), 0) AS score
        FROM tied t LEFT JOIN answer a ON a.item_id = t.item_id
        GROUP BY t.point_id`,
      )
      .all()
      .map((r) => [r.point_id, { total: r.total, solved: r.solved, score: r.score }]),
  );

/** Ids of items that have been answered right. */
export const solvedItems = (db: DatabaseSync): string[] =>
  db.prepare('SELECT DISTINCT item_id FROM answer WHERE correct = 1').all().map((r) => r.item_id as string);

/**
 * Logs answers. An item scores until it is first answered right: wrong costs WRONG, right gives RIGHT and solves it.
 * Returns the unknown ids; if there are any, nothing is saved.
 */
export function recordAnswers(db: DatabaseSync, answers: Answer[]): string[] {
  const question = db.prepare('SELECT topic_id, level FROM question WHERE id = ?');
  const card = db.prepare(
    "SELECT r.topic_id, 'card' AS level FROM match_item i JOIN match_round r ON r.id = i.round_id WHERE i.id = ? AND i.slot_id IS NOT NULL",
  );
  const solved = db.prepare('SELECT 1 FROM answer WHERE item_id = ? AND correct = 1');
  const insert = db.prepare('INSERT INTO answer VALUES (?, ?, ?, ?, ?)');
  // One answer per item: rows of one call share the timestamp.
  const rows = [...new Map(answers.map((a) => [a.id, a])).values()].map((a) => ({ a, item: question.get(a.id) ?? card.get(a.id) }));
  const unknown = rows.filter((r) => !r.item).map((r) => r.a.id);
  if (unknown.length) return unknown;
  const at = new Date().toISOString();
  transaction(db, () => {
    for (const { a, item } of rows) {
      if (solved.get(a.id)) continue;
      insert.run(a.id, at, item!.topic_id as string, a.correct ? 1 : 0, a.correct ? RIGHT[item!.level as TestLevel | 'card'] : WRONG);
    }
  });
  return [];
}
