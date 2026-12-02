import type { DragEvent } from 'react';
import { IconNotes, IconStarFilled } from '@tabler/icons-react';
import { DRAG_TYPE } from '../api';
import type { IndexEntry } from '../App';
import type { PointStats, ProgressState, Scores, Status } from '../types';
import { useLang } from '../i18n';
import { colorScore, levelColor } from '../progress';
import type { Group } from './Board';
import ScoreDot from './ScoreDot';

interface Props {
  group: Group;
  column: Status;
  entry: IndexEntry;
  progress: ProgressState;
  scores: Scores;
  pointStats: PointStats;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const dragStart = (id: string) => (e: DragEvent) => {
  e.stopPropagation();
  e.dataTransfer.setData(DRAG_TYPE, id);
  e.dataTransfer.effectAllowed = 'move';
};

function NoteCount({ n }: { n: number }) {
  const { t } = useLang();
  return n > 0 ? <span className="note-count" title={t.noteCount(n)}><IconNotes size={13} stroke={1.75} />{n}</span> : null;
}

/** A topic header with the topic's points that belong to this column. */
export default function TopicGroup({ group, column, entry, progress, scores, pointStats, selectedId, onSelect }: Props) {
  const { t } = useLang();
  const { topic, points } = group;
  const score = colorScore(topic, null, scores);
  const topicStatus = progress.items[topic.id]?.status;
  const total = topic.children.length;
  const done = topic.children.filter((p) => progress.items[p.id]?.status === 'complete').length;
  // Header is "foreign" in the Complete column while the topic itself is still in progress.
  const foreign = topicStatus !== column;

  return (
    <div data-group className="group">
      <div
        className={`group-head${foreign ? ' foreign' : ''}${selectedId === topic.id ? ' selected' : ''}${topic.course ? ' course' : ''}`}
        draggable
        onDragStart={dragStart(topic.id)}
        onClick={() => onSelect(topic.id)}
      >
        <div className="crumbs">{entry.path.slice(1).join(' › ') || entry.path.join(' › ')}</div>
        <div className="group-title">
          {topic.course && (
            <span className="course-star" style={{ color: levelColor(score) }} title={t.course[topic.course]}><IconStarFilled size={11} /></span>
          )}
          <span className="label">{topic.title}</span>
          <NoteCount n={progress.items[topic.id]?.notes.length ?? 0} />
          {total > 0 && <span className="counter">{done}/{total}</span>}
        </div>
      </div>
      {points.map((p) => (
        <div
          key={p.id}
          className={`point-card${selectedId === p.id ? ' selected' : ''}${p.course ? ' course' : ''}`}
          draggable
          onDragStart={dragStart(p.id)}
          onClick={() => onSelect(p.id)}
        >
          <ScoreDot score={colorScore(p, topic, scores, pointStats)} />
          <span className="point-title">{p.title}</span>
          <NoteCount n={progress.items[p.id]?.notes.length ?? 0} />
        </div>
      ))}
    </div>
  );
}
