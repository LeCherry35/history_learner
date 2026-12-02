/**
 * Progress settings: the one place to change scoring, level thresholds and colours (`docs/app.md` → Progress config).
 * Plain data without React, so the server reads it too.
 */

/** OKLCH colour: lightness 0–1, chroma, hue in degrees. */
export type Oklch = readonly [l: number, c: number, h: number];

export const PROGRESS = {
  /** Points for an answer; a match card counts as an easy question (server, `server/scores.ts`). */
  points: {
    right: { easy: 3, medium: 4, hard: 5, card: 3 },
    wrong: -2,
  },
  /** Levels: score threshold → colour, interpolated in between; the colour deepens as the score grows. Keep ascending. */
  levels: [
    { score: 0, color: [0.95, 0.04, 350] }, // pale pink
    { score: 10, color: [0.85, 0.15, 355] }, // pink
    { score: 50, color: [0.9, 0.18, 95] }, // yellow
    { score: 100, color: [0.82, 0.21, 150] }, // green
    { score: 250, color: [0.78, 0.16, 225] }, // light blue
    { score: 500, color: [0.5, 0.21, 265] }, // deep blue
  ],
  /** Colour of a score below 0. */
  negative: [0.88, 0.01, 260],
  /** Header progress bar: percent of the bar → score whose level colour is there. */
  headerScale: [
    [0, 10],
    [30, 50],
    [60, 100],
    [80, 250],
    [100, 500],
  ],
  /** Share of the level colour in the explorer tree rows, %; the rest is the tree background. */
  treeTint: 75,
  /** Success (right answers, right cards): the top level's colour. Errors are red. */
  success: 500,
  /** Test difficulty → score whose level colour it takes. */
  difficulty: { easy: 50, medium: 100, hard: 250 },
  /** Stars of the match test. */
  stars: 50,
} as const satisfies {
  points: { right: Record<string, number>; wrong: number };
  levels: readonly { score: number; color: Oklch }[];
  negative: Oklch;
  headerScale: readonly (readonly [percent: number, score: number])[];
  treeTint: number;
  success: number;
  difficulty: Record<string, number>;
  stars: number;
};
