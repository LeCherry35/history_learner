import { useRef, useState } from 'react';
import { DRAG_TYPE } from '../api';
import { topicIdOf, type Index } from '../App';
import type { ProgressState, Status } from '../types';
import type { Group } from './Board';
import { useLang } from '../i18n';
import TopicGroup from './TopicGroup';

interface Props {
  status: Status;
  title: string;
  groups: Group[];
  index: Index;
  progress: ProgressState;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDrop: (id: string, order: number) => void;
}

export default function Column({ status, title, groups, index, progress, selectedId, onSelect, onDrop }: Props) {
  const { t } = useLang();
  const listRef = useRef<HTMLDivElement>(null);
  /** Group index before which the dragged item would be inserted; null when not dragging over. */
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const ids = groups.map((g) => g.topic.id);

  const positionFromEvent = (clientY: number): number => {
    const els = listRef.current?.querySelectorAll<HTMLElement>('[data-group]') ?? [];
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (clientY < r.top + r.height / 2) return i;
    }
    return els.length;
  };

  /** Order value placing the topic between its new neighbours (excluding the topic itself). */
  const orderFor = (draggedId: string, pos: number): number => {
    const self = topicIdOf(index, draggedId);
    const others = ids.filter((id) => id !== self);
    const before = ids.slice(0, pos).filter((id) => id !== self).length;
    const prev = others[before - 1];
    const next = others[before];
    const o = (id: string) => progress.items[id].order;
    if (prev === undefined && next === undefined) return Date.now();
    if (prev === undefined) return o(next) - 1;
    if (next === undefined) return o(prev) + 1;
    return (o(prev) + o(next)) / 2;
  };

  return (
    <div
      className={`column ${status}${insertAt !== null ? ' drop-active' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setInsertAt(positionFromEvent(e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setInsertAt(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData(DRAG_TYPE);
        const pos = positionFromEvent(e.clientY);
        setInsertAt(null);
        if (id) onDrop(id, orderFor(id, pos));
      }}
    >
      <div className="column-head">
        <span>{title}</span>
        <span className="count">{groups.length}</span>
      </div>
      <div className="column-list" ref={listRef}>
        {groups.map((g, i) => (
          <div key={g.topic.id}>
            {insertAt === i && <div className="insert-marker" />}
            <TopicGroup
              group={g}
              column={status}
              entry={index.get(g.topic.id)!}
              progress={progress}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          </div>
        ))}
        {insertAt === groups.length && <div className="insert-marker" />}
        {groups.length === 0 && insertAt === null && <div className="empty">{t.dropOnBoard}</div>}
      </div>
    </div>
  );
}
