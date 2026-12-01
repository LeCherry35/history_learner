import type { ProgramNode, ProgressState, Status } from '../src/types.ts';
import type { IndexedNode } from './parseProgram.ts';

/**
 * Status rules between a topic and its points:
 * - a started point (in progress / complete) ⇒ its topic is at least in progress;
 * - topic in progress ⇒ every point is in progress or complete;
 * - topic complete ⇒ every point is complete.
 * Era/period ids apply the change to every topic beneath them.
 */
/** Bring saved data in line with the rules (e.g. data saved before points existed). */
export function normalize(state: ProgressState, index: Map<string, IndexedNode>) {
  for (const [id, item] of Object.entries(state.items)) {
    const level = index.get(id)?.node.level;
    if (item.status && (level === 'topic' || level === 'point')) {
      const before = item.startedAt;
      applyStatus(state, index, id, item.status);
      item.startedAt = before ?? item.startedAt;
    }
  }
}

export function applyStatus(
  state: ProgressState,
  index: Map<string, IndexedNode>,
  id: string,
  status: Status | null,
  order?: number,
) {
  const now = new Date().toISOString();

  const setRaw = (nodeId: string, s: Status | null) => {
    const it = (state.items[nodeId] ??= { order: 0, notes: [] });
    if (s === null) {
      delete it.status;
      return;
    }
    if (s === 'in_progress' && it.status !== 'in_progress') it.startedAt ??= now;
    if (s === 'complete' && it.status !== 'complete') it.completedAt = now;
    it.status = s;
  };

  const setTopic = (topic: ProgramNode, s: Status | null) => {
    setRaw(topic.id, s);
    for (const p of topic.children) {
      const cur = state.items[p.id]?.status;
      if (s === null || s === 'complete') setRaw(p.id, s);
      else if (!cur) setRaw(p.id, 'in_progress');
    }
  };

  const entry = index.get(id);
  if (!entry) return;
  const { node, parent } = entry;

  if (node.level === 'point') {
    if (!parent || status === null) return; // a point can't be "not started" on its own
    const topicStatus = state.items[parent.id]?.status;
    if (!topicStatus) setTopic(parent, 'in_progress');
    setRaw(node.id, status);
    if (status === 'in_progress' && topicStatus === 'complete') setRaw(parent.id, 'in_progress');
    if (order !== undefined && !topicStatus) state.items[parent.id].order = order;
    return;
  }

  const topics: ProgramNode[] = [];
  const collect = (n: ProgramNode) => (n.level === 'topic' ? topics.push(n) : n.children.forEach(collect));
  collect(node);
  const bulk = node.level !== 'topic';
  topics.forEach((t, i) => {
    // Bulk "start" only starts topics not yet on the board; it never reopens completed ones.
    if (bulk && status === 'in_progress' && state.items[t.id]?.status) return;
    setTopic(t, status);
    if (order !== undefined && status !== null) state.items[t.id].order = order + i * 1e-6;
  });
}
