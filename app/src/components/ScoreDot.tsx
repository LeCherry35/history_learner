import { levelColor } from '../progress';

/** A dot in the level colour of a score. */
export default function ScoreDot({ score, title }: { score: number; title?: string }) {
  return <span className="dot" style={{ background: levelColor(score) }} title={title} />;
}
