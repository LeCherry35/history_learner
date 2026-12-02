import type { Index } from '../App';
import type { PointStats, ProgramNode, ProgressState, Scores, Status } from '../types';
import Column from './Column';

interface Props {
  index: Index;
  progress: ProgressState;
  scores: Scores;
  pointStats: PointStats;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, status: Status, order: number) => void;
}

const COLUMNS: Status[] = ['in_progress', 'complete'];

export interface Group {
  topic: ProgramNode;
  /** Points of the topic shown in this column. */
  points: ProgramNode[];
}

/**
 * In Progress: topics in progress with their in-progress points.
 * Complete: topics that are complete or have completed points, with those points.
 */
function groupsFor(status: Status, index: Index, progress: ProgressState): Group[] {
  const st = (id: string) => progress.items[id]?.status;
  const groups: Group[] = [];
  for (const [id, item] of Object.entries(progress.items)) {
    const entry = index.get(id);
    if (!entry || entry.node.level !== 'topic' || !item.status) continue;
    const points = entry.node.children.filter((p) => st(p.id) === status);
    if (item.status === status || points.length > 0) groups.push({ topic: entry.node, points });
  }
  return groups.sort((a, b) => progress.items[a.topic.id].order - progress.items[b.topic.id].order);
}

export default function Board({ index, progress, scores, pointStats, selectedId, onSelect, onMove }: Props) {
  return (
    <section className="board">
      {COLUMNS.map((status) => (
        <Column
          key={status}
          status={status}
          groups={groupsFor(status, index, progress)}
          index={index}
          progress={progress}
          scores={scores}
          pointStats={pointStats}
          selectedId={selectedId}
          onSelect={onSelect}
          onDrop={(id, order) => onMove(id, status, order)}
        />
      ))}
    </section>
  );
}
