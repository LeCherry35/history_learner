/** Progress colours and calculations; every place that shows progress uses these, with settings from `config.ts`. */
import type { CSSProperties } from 'react';
import type { PointStats, ProgramNode, Scores } from '../types';
import { PROGRESS, type Oklch } from './config';

export { PROGRESS } from './config';

/** Hue along the shorter arc. */
const mixHue = (a: number, b: number, k: number) => (a + ((((b - a) % 360) + 540) % 360 - 180) * k + 360) % 360;

function scoreColor(score: number): Oklch {
  const { levels, negative } = PROGRESS;
  if (score < 0) return negative;
  const i = levels.findIndex((l) => score <= l.score);
  if (i <= 0) return levels[i === 0 ? 0 : levels.length - 1].color;
  const { score: v0, color: [l0, c0, h0] } = levels[i - 1];
  const { score: v1, color: [l1, c1, h1] } = levels[i];
  const k = (score - v0) / (v1 - v0);
  return [l0 + (l1 - l0) * k, c0 + (c1 - c0) * k, mixHue(h0, h1, k)];
}

/** CSS colour of a score's level. */
export const levelColor = (score: number) => `oklch(${scoreColor(score).join(' ')})`;

/** Full level colour with readable text. */
export function scoreStyle(score: number): CSSProperties {
  return { background: levelColor(score), color: scoreColor(score)[0] < 0.65 ? '#fff' : '#1f2328' };
}

/** Soft, opaque tint for the explorer tree (opaque, so nested folder blocks don't stack up); text keeps the theme colour. */
export function scoreTint(score: number): CSSProperties {
  return { background: `color-mix(in oklch, ${levelColor(score)} ${PROGRESS.treeTint}%, var(--tree-bg))`, color: 'var(--tint-text)' };
}

/** Badge style of a test difficulty. */
export const difficultyStyle = (level: keyof typeof PROGRESS.difficulty) => scoreStyle(PROGRESS.difficulty[level]);

/** Colours of the 5 levels above the start, for confetti and the like. */
export const levelPalette = () => PROGRESS.levels.slice(1).map((l) => levelColor(l.score));

/** Palette CSS variables (`--success`, `--star`, `--easy`/`--medium`/`--hard`), set on the root in `main.tsx`. */
export function levelVars(): Record<string, string> {
  const vars: Record<string, string> = { '--success': levelColor(PROGRESS.success), '--star': levelColor(PROGRESS.stars) };
  for (const [k, s] of Object.entries(PROGRESS.difficulty)) vars[`--${k}`] = levelColor(s);
  return vars;
}

/** Header background: the full-width level scale, covered with the panel colour after `pct` percent. */
export const progressBackground = (pct: number) =>
  `linear-gradient(90deg, transparent ${pct}%, var(--panel) ${pct}%), ` +
  `linear-gradient(in oklch 90deg, ${PROGRESS.headerScale.map(([p, s]) => `${levelColor(s)} ${p}%`).join(', ')})`;

export const topicsOf = (node: ProgramNode): ProgramNode[] => (node.level === 'topic' ? [node] : node.children.flatMap(topicsOf));

export interface NodeScore {
  /** Total of the topics. */
  sum: number;
  /** Average over all the topics, untouched ones as 0: the node's colour. */
  avg: number;
}

/** Scores of the topics under a node (itself if a topic); undefined when none has answers. */
export function nodeScore(node: ProgramNode, scores: Scores): NodeScore | undefined {
  const topics = topicsOf(node);
  if (!topics.some((t) => t.id in scores)) return undefined;
  const sum = topics.reduce((n, t) => n + (scores[t.id] ?? 0), 0);
  return { sum, avg: sum / topics.length };
}

/**
 * Score that colours a point: its own score × N, N the points of its topic that have tests; so the level thresholds
 * of a point are the topic's divided by N, and the average over the points is the topic's score.
 * Undefined for a point without tests.
 */
export function pointScore(point: ProgramNode, topic: ProgramNode, stats: PointStats): number | undefined {
  const stat = stats[point.id];
  if (!stat) return undefined;
  return stat.score * topic.children.filter((c) => stats[c.id]).length;
}

/** A point with tests whose score is below its topic's average. */
export const isWeakPoint = (point: ProgramNode, topic: ProgramNode, stats: PointStats, scores: Scores) =>
  (pointScore(point, topic, stats) ?? Infinity) < (scores[topic.id] ?? 0);

/** Score that colours a node: a point its own (its topic's without point stats), others their average; 0 without answers. */
export function colorScore(node: ProgramNode, parent: ProgramNode | null, scores: Scores, stats?: PointStats) {
  if (node.level === 'point' && parent) return (stats ? pointScore(node, parent, stats) : nodeScore(parent, scores)?.avg) ?? 0;
  return nodeScore(node, scores)?.avg ?? 0;
}

/** Score of a fully learned topic for the header: the second-to-last level threshold (light blue). */
export const topicMax = () => PROGRESS.levels[PROGRESS.levels.length - 2].score;

/** Overall progress over the course topics only: each topic counts 0…`topicMax()`, 100 % = course topics × `topicMax()`. */
export function overallProgress(roots: ProgramNode[], scores: Scores) {
  const topics = roots.flatMap(topicsOf).filter((t) => t.course);
  const cap = topicMax();
  const points = topics.reduce((n, t) => n + Math.min(cap, Math.max(0, scores[t.id] ?? 0)), 0);
  const max = topics.length * cap;
  const pct = max ? Math.min(100, Math.max(0, (points / max) * 100)) : 0;
  return { pct, points, max };
}
