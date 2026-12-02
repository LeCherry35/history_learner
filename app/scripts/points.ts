/** Points of a topic by their number (1-based, in the topic's order), for the test scripts. */
import type { DatabaseSync } from 'node:sqlite';

/** Point ids of a topic; point number n is at index n - 1. */
export const topicPoints = (db: DatabaseSync, topicId: string): string[] =>
  db.prepare("SELECT id FROM node WHERE parent_id = ? AND level = 'point' ORDER BY pos").all(topicId).map((r) => r.id as string);

/** Point ids for the given numbers: 1–3 distinct valid numbers; otherwise adds an error and returns []. */
export function pointIds(nums: unknown, points: string[], at: string, errors: string[]): string[] {
  if (!Array.isArray(nums) || !nums.length || nums.length > 3) {
    errors.push(`${at}: points must be 1–3 point numbers`);
    return [];
  }
  const bad = nums.filter((n) => !Number.isInteger(n) || n < 1 || n > points.length);
  if (bad.length) errors.push(`${at}: no point ${bad.join(', ')} (the topic has ${points.length})`);
  if (new Set(nums).size !== nums.length) errors.push(`${at}: the same point twice`);
  return bad.length ? [] : nums.map((n) => points[n - 1]);
}
