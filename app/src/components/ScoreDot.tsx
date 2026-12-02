import type { PointStat } from '../types';
import { useLang } from '../i18n';
import { levelColor } from '../progress';

/** A dot in the level colour of a score. */
export default function ScoreDot({ score, title }: { score: number; title?: string }) {
  return <span className="dot" style={{ background: levelColor(score) }} title={title} />;
}

/** "solved/total" of a point; nothing without tied items. */
export function PointCount({ stat }: { stat?: PointStat }) {
  const { t } = useLang();
  if (!stat) return null;
  return <span className="point-count muted" title={t.pointSolvedHint(stat.solved, stat.total)}>{stat.solved}/{stat.total}</span>;
}
