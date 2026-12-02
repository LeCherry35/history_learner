import type { ReactNode } from 'react';
import { ActionIcon, Button, Tooltip } from '@mantine/core';
import { IconMinus, IconPlus, IconStarFilled } from '@tabler/icons-react';
import { DRAG_TYPE } from '../api';
import type { Index } from '../App';
import type { ProgramNode, Scores } from '../types';
import { useLang } from '../i18n';
import { nodeScore, scoreTint } from '../progress';

interface Props {
  title: string;
  /** Topics of the column, in board order. */
  topics: ProgramNode[];
  index: Index;
  scores: Scores;
  /** Topic ids that have a test. */
  testIds: Set<string>;
  /** Topic ids already in the test. */
  picked: Set<string>;
  onAdd: (ids: string[]) => void;
  onRemove: (id: string) => void;
  empty: string;
  /** Extra buttons in the head. */
  actions?: ReactNode;
}

/** A column of topics (in progress or complete) to drag or add into the test. */
export default function TestPickColumn({ title, topics, index, scores, testIds, picked, onAdd, onRemove, empty, actions }: Props) {
  const { t } = useLang();
  const addable = topics.filter((n) => testIds.has(n.id) && !picked.has(n.id)).map((n) => n.id);

  return (
    <div className="test-pick">
      <div className="test-pick-head">
        <span className="test-pick-title eyebrow">{title}</span>
        <Tooltip label={t.addAllHint}>
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            leftSection={<IconPlus size={12} />}
            disabled={!addable.length}
            onClick={() => onAdd(addable)}
          >
            {t.addAll}
          </Button>
        </Tooltip>
        {actions}
      </div>
      <div className="test-pick-list">
        {topics.length === 0 && <div className="empty">{empty}</div>}
        {topics.map((n) => {
          const hasTest = testIds.has(n.id);
          const isPicked = picked.has(n.id);
          const score = nodeScore(n, scores);
          const tint = score ? scoreTint(score.avg) : undefined;
          const path = index.get(n.id)?.path ?? [];
          return (
            <div
              key={n.id}
              className={`test-pick-row${n.course ? ' course' : ''}${tint ? ' scored' : ''}${hasTest ? '' : ' no-test'}${isPicked ? ' picked' : ''}`}
              style={tint}
              draggable={hasTest}
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, n.id);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              title={hasTest ? n.title : t.noTest}
            >
              <div className="crumbs">{path.slice(1).join(' › ') || path.join(' › ')}</div>
              <div className="test-pick-line">
                {n.course && <span className="course-star" title={t.course[n.course]}><IconStarFilled size={11} /></span>}
                <span className="label">{n.title}</span>
                {score && <span className="score-pill">{score.sum}</span>}
                {!hasTest ? (
                  <span className="muted small">{t.noTest}</span>
                ) : isPicked ? (
                  <ActionIcon size="sm" color={tint ? 'dark' : 'gray'} title={t.remove} aria-label={t.remove} onClick={() => onRemove(n.id)}>
                    <IconMinus size={14} />
                  </ActionIcon>
                ) : (
                  <ActionIcon size="sm" color={tint ? 'dark' : 'gray'} title={t.add} aria-label={t.add} onClick={() => onAdd([n.id])}>
                    <IconPlus size={14} />
                  </ActionIcon>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
