import { useEffect, useMemo, useState } from 'react';
import { ActionIcon, CloseButton, TextInput, Tooltip } from '@mantine/core';
import { IconCheck, IconChevronRight, IconChevronsUp, IconFileText, IconFolder, IconFolderOpen, IconSearch, IconStarFilled } from '@tabler/icons-react';
import { DRAG_TYPE } from '../api';
import { nodeScore, pointScore, scoreTint, topicsOf, type NodeScore } from '../progress';
import { useLang } from '../i18n';
import type { PointStats, ProgramNode, ProgressState, Scores } from '../types';
import ScoreDot from './ScoreDot';

const EXPANDED_KEY = 'learner.expanded';

function loadExpanded(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

interface Props {
  roots: ProgramNode[];
  progress: ProgressState;
  /** Colour the status dots. */
  scores: Scores;
  /** Colour the dots of points by their accuracy. */
  pointStats?: PointStats;
  /** Also tint the rows by score (the main page). */
  tinted?: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Called when a board card is dropped on the tree; without it the tree is not a drop target. */
  onDropBack?: (id: string) => void;
  hint?: string;
  /** Topic ids already in the test (the Tests page): outlined, and their folders count them. */
  picked?: Set<string>;
}

/** Leaf items under a node (the node itself if it is a leaf). */
function leaves(node: ProgramNode): ProgramNode[] {
  return node.children.length ? node.children.flatMap(leaves) : [node];
}

/** Returns the set of ids to show for a search query (matches + their ancestors), or null for no filter. */
function filterIds(roots: ProgramNode[], query: string): Set<string> | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const visible = new Set<string>();
  const addAll = (node: ProgramNode) => {
    visible.add(node.id);
    node.children.forEach(addAll);
  };
  const walk = (node: ProgramNode): boolean => {
    if (node.title.toLowerCase().includes(q)) {
      addAll(node); // a matching folder shows all of its contents
      return true;
    }
    const childMatch = node.children.map(walk).some(Boolean);
    if (childMatch) visible.add(node.id);
    return childMatch;
  };
  roots.forEach(walk);
  return visible;
}

export default function ExplorerTree({ roots, progress, scores, pointStats, tinted, selectedId, onSelect, onDropBack, hint, picked }: Props) {
  const { t } = useLang();
  const [expanded, setExpanded] = useState<Set<string>>(loadExpanded);
  const [query, setQuery] = useState('');
  const [dropActive, setDropActive] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]));
    } catch {
      /* storage unavailable */
    }
  }, [expanded]);

  const visible = useMemo(() => filterIds(roots, query), [roots, query]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const statusOf = (id: string) => progress.items[id]?.status;

  /** Score of a point: its own with point stats (none without tests), else its topic's; none while the topic has no answers. */
  const pointOf = (node: ProgramNode, parent: ProgramNode, parentScore?: NodeScore): NodeScore | undefined => {
    if (!parentScore) return undefined;
    if (!pointStats) return parentScore;
    const s = pointScore(node, parent, pointStats);
    return s === undefined ? undefined : { sum: s, avg: s };
  };

  const renderNode = (node: ProgramNode, depth: number, parent?: ProgramNode, parentScore?: NodeScore) => {
    if (visible && !visible.has(node.id)) return null;
    const isFolder = node.children.length > 0;
    const open = visible ? true : expanded.has(node.id);
    const status = statusOf(node.id);
    const isPoint = node.level === 'point';
    // A topic is coloured by its score, an era or period by the average of its topics, a point by its own score;
    // nodes without answers stay plain.
    const score = isPoint && parent ? pointOf(node, parent, parentScore) : nodeScore(node, scores);
    const scored = tinted && score ? scoreTint(score.avg) : undefined;
    const courseTopics = isPoint || node.level === 'topic' ? 0 : topicsOf(node).filter((n) => n.course).length;
    const isPicked = !!picked?.has(node.id);
    const pickedIn = picked?.size && isFolder && node.level !== 'topic' ? topicsOf(node).filter((n) => picked.has(n.id)).length : 0;
    let counter: string | null = null;
    if (isFolder) {
      const ls = leaves(node);
      const done = ls.filter((l) => statusOf(l.id) === 'complete').length;
      counter = `${done}/${ls.length}`;
    }
    return (
      // A coloured folder tints its block too, so the gaps between its rows take its colour.
      <div key={node.id} style={isFolder && scored ? { background: scored.background } : undefined}>
        <div
          className={`tree-row level-${node.level}${selectedId === node.id ? ' selected' : ''}${scored ? ' scored' : ''}${node.course ? ' course' : ''}${isPicked ? ' picked' : ''}`}
          style={{ paddingLeft: 8 + depth * 16, ...scored }}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG_TYPE, node.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onClick={() => {
            onSelect(node.id);
            if (isFolder && !visible) toggle(node.id);
          }}
          title={node.title}
        >
          <span
            className={`chevron${open ? ' open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              if (isFolder) toggle(node.id);
            }}
          >
            {isFolder && <IconChevronRight size={14} stroke={2} />}
          </span>
          <span className="icon">
            {isFolder ? (
              open ? <IconFolderOpen size={16} stroke={1.5} /> : <IconFolder size={16} stroke={1.5} />
            ) : (
              <IconFileText size={16} stroke={1.5} />
            )}
          </span>
          {node.course && !isPoint && <span className="course-star" title={t.course[node.course]}><IconStarFilled size={11} /></span>}
          <span className="label">{node.title}</span>
          {courseTopics > 0 && (
            <span className="course-star" title={t.courseTopics(courseTopics)}><IconStarFilled size={11} />{courseTopics}</span>
          )}
          {scored && score && !isPoint && <span className="score-pill">{score.sum}</span>}
          {pickedIn > 0 && (
            <span className="picked-count" title={t.inTest}><IconCheck size={12} stroke={2.5} />{pickedIn}</span>
          )}
          {counter && <span className="counter">{counter}</span>}
          {isPicked && <span className="picked-mark" title={t.inTest}><IconCheck size={14} stroke={2.25} /></span>}
          {status && <ScoreDot score={score?.avg ?? 0} title={t.status[status]} />}
        </div>
        {isFolder && open && node.children.map((c) => renderNode(c, depth + 1, node, score))}
      </div>
    );
  };

  return (
    <aside
      className={`explorer${dropActive ? ' drop-active' : ''}`}
      onDragOver={(e) => {
        if (onDropBack && e.dataTransfer.types.includes(DRAG_TYPE)) {
          e.preventDefault();
          setDropActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false);
      }}
      onDrop={(e) => {
        setDropActive(false);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (onDropBack && id && progress.items[id]?.status) onDropBack(id);
      }}
    >
      <div className="explorer-head">
        <TextInput
          placeholder={t.filter}
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          leftSection={<IconSearch size={14} />}
          rightSection={query && <CloseButton size="xs" onClick={() => setQuery('')} aria-label={t.close} />}
        />
        <Tooltip label={t.collapseAll}>
          <ActionIcon aria-label={t.collapseAll} onClick={() => setExpanded(new Set())}>
            <IconChevronsUp size={16} stroke={1.75} />
          </ActionIcon>
        </Tooltip>
      </div>
      <div className="tree">{roots.map((r) => renderNode(r, 0))}</div>
      {hint && <div className="explorer-hint">{hint}</div>}
    </aside>
  );
}
