import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Checkbox, CloseButton, NumberInput, SegmentedControl, Tooltip } from '@mantine/core';
import { IconArrowLeft, IconCheck, IconChevronRight, IconPlayerPlay, IconStarFilled } from '@tabler/icons-react';
import { api, DRAG_TYPE } from '../api';
import { TEST_LEVELS, type Answer, type MatchRound, type PointStats, type ProgramNode, type ProgressState, type Scores, type Status, type TestLevel, type TopicTest } from '../types';
import { buildRounds, filterLevels, filterPoints, filterUnsolved, mergeWiki, pickQuestions, roundGroupCount, type LoadedTest, type MixedQuestion } from '../testMix';
import { useLang } from '../i18n';
import { colorScore, isWeakPoint, topicsOf } from '../progress';
import ScoreDot, { PointCount } from './ScoreDot';
import ExplorerTree from './ExplorerTree';
import TestPage, { LevelBadge, type QuizMode } from './TestPage';
import MatchTest from './MatchTest';
import TestPickColumn from './TestPickColumn';
import type { Index } from '../App';

interface Props {
  program: ProgramNode[];
  index: Index;
  progress: ProgressState;
  scores: Scores;
  pointStats: PointStats;
  /** Topic ids that have a test. */
  testIds: Set<string>;
  /** Saves judged answers for scoring. */
  onAnswer: (answers: Answer[]) => void;
}

const SETUP_KEY = 'learner.testSetup';
const DEFAULT_SETUP: Setup = { topics: [], skip: {}, levels: TEST_LEVELS, questions: 10, rounds: 3, mode: 'end', unsolved: false, showDone: false };

interface Setup {
  topics: string[];
  /** Topic id → its points left out of the test. */
  skip: Record<string, string[]>;
  /** The Complete column is open. */
  showDone: boolean;
  levels: TestLevel[];
  /** Only questions and cards not yet answered right. */
  unsolved: boolean;
  questions: number;
  rounds: number;
  mode: QuizMode;
}

const levelCounts = (t: TopicTest) =>
  TEST_LEVELS.map((l) => t.questions.filter((q) => q.level === l).length).join('/');

function loadSetup(): Setup {
  try {
    return { ...DEFAULT_SETUP, ...JSON.parse(localStorage.getItem(SETUP_KEY) ?? '{}') };
  } catch {
    return DEFAULT_SETUP;
  }
}

/** The program with only topics that have a test (without points) and the folders that contain them. */
function prune(nodes: ProgramNode[], testIds: Set<string>): ProgramNode[] {
  return nodes.flatMap((n) => {
    if (n.level === 'topic') return testIds.has(n.id) ? [{ ...n, children: [] }] : [];
    if (n.level === 'point') return [];
    const children = prune(n.children, testIds);
    return children.length ? [{ ...n, children }] : [];
  });
}


function findNode(nodes: ProgramNode[], id: string): ProgramNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const found = findNode(n.children, id);
    if (found) return found;
  }
  return null;
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(Math.floor(n) || 0, max));

type Phase = 'setup' | 'quiz' | 'match';

/** Topics with the given status, in board order. */
function topicsWith(status: Status, index: Index, progress: ProgressState): ProgramNode[] {
  return Object.entries(progress.items)
    .filter(([id, item]) => item.status === status && index.get(id)?.node.level === 'topic')
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([id]) => index.get(id)!.node);
}

/** The points of a chosen topic with checkboxes: a dropped point's questions and boxes leave the test. */
function PointPicker({ topic, test, pointStats, scores, skip, onChange }: {
  topic: ProgramNode;
  test?: TopicTest;
  pointStats: PointStats;
  scores: Scores;
  skip: string[];
  onChange: (skip: string[]) => void;
}) {
  const { t } = useLang();
  const points = topic.children;
  const count = (id: string) => test?.questions.filter((q) => q.points?.includes(id)).length ?? 0;
  const weak = points.filter((p) => isWeakPoint(p, topic, pointStats, scores)).map((p) => p.id);
  return (
    <div className="point-picker">
      <div className="point-picker-head">
        <Button size="compact-xs" variant="subtle" color="gray" disabled={!skip.length} onClick={() => onChange([])}>
          {t.pointsAll}
        </Button>
        <Tooltip label={t.pointsWeakHint}>
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            disabled={!weak.length}
            onClick={() => onChange(points.filter((p) => !weak.includes(p.id)).map((p) => p.id))}
          >
            {t.pointsWeak}
          </Button>
        </Tooltip>
      </div>
      {points.map((p) => (
        <Checkbox
          key={p.id}
          size="xs"
          checked={!skip.includes(p.id)}
          onChange={() => onChange(skip.includes(p.id) ? skip.filter((x) => x !== p.id) : [...skip, p.id])}
          label={
            <span className="point-pick-row">
              <ScoreDot score={colorScore(p, topic, scores, pointStats)} />
              <span className="label">{p.title}</span>
              <PointCount stat={pointStats[p.id]} />
              <span className="muted small" title={t.pointCountHint(count(p.id))}>{t.pointCount(count(p.id))}</span>
            </span>
          }
        />
      ))}
    </div>
  );
}

export default function TestsPage({ program, index, progress, scores, pointStats, testIds, onAnswer: saveAnswers }: Props) {
  const { t: msg } = useLang();
  const [setup, setSetup] = useState<Setup>(loadSetup);
  const [tests, setTests] = useState<Record<string, TopicTest>>({});
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<MixedQuestion[]>([]);
  const [rounds, setRounds] = useState<MatchRound[]>([]);
  const [wiki, setWiki] = useState<Record<string, string>>({});
  const [run, setRun] = useState(0);
  const [solved, setSolved] = useState<Set<string>>(new Set());
  /** Topics of the test whose points are shown. */
  const [open, setOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    api.solved().then(
      (ids) => setSolved((s) => new Set([...s, ...ids])),
      (e) => setError(String(e)),
    );
  }, []);

  /** Marks right answers solved locally, so a Retry excludes them without waiting for the server. */
  const onAnswer = (answers: Answer[]) => {
    const right = answers.filter((a) => a.correct).map((a) => a.id);
    if (right.length) setSolved((s) => new Set([...s, ...right]));
    saveAnswers(answers);
  };

  const roots = useMemo(() => prune(program, testIds), [program, testIds]);
  const topics = useMemo(
    () => setup.topics.map((id) => findNode(roots, id)).filter((n): n is ProgramNode => !!n),
    [roots, setup.topics],
  );

  useEffect(() => {
    try {
      localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
    } catch {
      /* storage unavailable */
    }
  }, [setup]);

  useEffect(() => {
    topics
      .filter((t) => !tests[t.id])
      .forEach((t) =>
        api.test(t.id).then(
          (test) => setTests((all) => ({ ...all, [t.id]: test })),
          (e) => setError(String(e)),
        ),
      );
  }, [topics, tests]);

  const chosen: LoadedTest[] = topics.filter((t) => tests[t.id]).map((t) => ({ ...tests[t.id], id: t.id }));
  const ready = chosen.length === topics.length && topics.length > 0;
  const pointed = filterPoints(chosen, setup.skip);
  const base = setup.unsolved ? filterUnsolved(pointed, solved) : pointed;
  const leveled = filterLevels(base, setup.levels);
  const maxQuestions = leveled.reduce((n, t) => n + t.questions.length, 0);
  const maxRounds = roundGroupCount(leveled);
  const qCount = clamp(setup.questions, maxQuestions);
  const rCount = clamp(setup.rounds, maxRounds);

  /** Adds the topics under the given nodes; nodes without a test are skipped (they are not in `roots`). */
  const add = (...nodeIds: string[]) => {
    const ids = nodeIds
      .map((id) => findNode(roots, id))
      .flatMap((node) => (node ? topicsOf(node) : []))
      .map((n) => n.id);
    setSetup((s) => ({ ...s, topics: [...s.topics, ...[...new Set(ids)].filter((t) => !s.topics.includes(t))] }));
  };
  const picked = useMemo(() => new Set(setup.topics), [setup.topics]);
  const inProgress = useMemo(() => topicsWith('in_progress', index, progress), [index, progress]);
  const done = useMemo(() => topicsWith('complete', index, progress), [index, progress]);
  const toggleDone = () => setSetup((s) => ({ ...s, showDone: !s.showDone }));
  const remove = (id: string) =>
    setSetup((s) => {
      const { [id]: _, ...skip } = s.skip;
      return { ...s, topics: s.topics.filter((t) => t !== id), skip };
    });
  const pickProps = { index, scores, testIds, picked, onAdd: (ids: string[]) => add(...ids), onRemove: remove };
  /** Sets the dropped points of a topic; none dropped removes the entry. */
  const setSkip = (topicId: string, ids: string[]) =>
    setSetup((s) => {
      const { [topicId]: _, ...skip } = s.skip;
      return { ...s, skip: ids.length ? { ...skip, [topicId]: ids } : skip };
    });
  const toggleOpen = (id: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleLevel = (l: TestLevel) =>
    setSetup((s) => ({
      ...s,
      levels: s.levels.includes(l) ? s.levels.filter((x) => x !== l) : TEST_LEVELS.filter((x) => x === l || s.levels.includes(x)),
    }));

  /** Tests of the topics not in the test, loaded on demand: with the chosen ones, the source of noise cards for small visual rounds. */
  const loadOthers = async (): Promise<TopicTest[]> => {
    const ids = [...testIds].filter((id) => !picked.has(id));
    const missing = ids.filter((id) => !tests[id]);
    const loaded = await Promise.all(missing.map((id) => api.test(id).then((test) => [id, test] as const)));
    if (loaded.length) setTests((all) => ({ ...all, ...Object.fromEntries(loaded) }));
    const got = Object.fromEntries(loaded);
    return ids.map((id) => tests[id] ?? got[id]).filter(Boolean);
  };

  /** Loading the other topics can take a while: a second click must not start another test. */
  const [starting, setStarting] = useState(false);
  const start = async () => {
    if (starting) return;
    setStarting(true);
    let others: TopicTest[] = [];
    if (rCount > 0) {
      try {
        others = await loadOthers();
      } catch (e) {
        setError(String(e)); // the rounds still work, only without noise cards
      }
    }
    setStarting(false);
    const qs = pickQuestions(leveled, qCount);
    const rs = buildRounds(leveled, rCount, [...chosen, ...others]);
    setQuestions(qs);
    setRounds(rs);
    setWiki(mergeWiki([...chosen, ...others]));
    setRun((r) => r + 1);
    setPhase(qs.length ? 'quiz' : 'match');
  };

  if (phase === 'match') {
    return <MatchTest key={run} rounds={rounds} wiki={wiki} onBack={() => setPhase('setup')} onAnswer={onAnswer} />;
  }

  if (phase === 'quiz') {
    return (
      <div className="test-page" key={run}>
        <div className="test-head">
          <Button variant="subtle" color="gray" leftSection={<IconArrowLeft size={14} />} onClick={() => setPhase('setup')}>
            {msg.toSetup}
          </Button>
          <h2>{msg.testOf(chosen.length)}</h2>
          <SegmentedControl
            title={msg.modeHint}
            value={setup.mode}
            onChange={(m) => setSetup((s) => ({ ...s, mode: m as QuizMode }))}
            data={(['end', 'instant'] as const).map((m) => ({ value: m, label: msg.mode[m] }))}
          />
        </div>
        <TestPage
          questions={questions}
          mode={setup.mode}
          topicTitle={(q) => findNode(roots, q.topicId)?.title ?? q.topic}
          onRetry={start}
          onAnswer={onAnswer}
          onNext={rounds.length ? () => setPhase('match') : undefined}
        />
      </div>
    );
  }

  return (
    <div className="main">
      <ExplorerTree
        roots={roots}
        progress={progress}
        scores={scores}
        pointStats={pointStats}
        tinted
        selectedId={null}
        onSelect={() => {}}
        hint={msg.testTreeHint}
        picked={picked}
      />
      <TestPickColumn
        {...pickProps}
        title={msg.status.in_progress}
        topics={inProgress}
        empty={msg.noTopicsInProgress}
        actions={
          <Tooltip label={msg.showDoneHint}>
            <Button
              size="compact-xs"
              variant={setup.showDone ? 'light' : 'subtle'}
              color="gray"
              leftSection={<IconCheck size={12} />}
              onClick={toggleDone}
            >
              {msg.status.complete}
            </Button>
          </Tooltip>
        }
      />
      {setup.showDone && (
        <TestPickColumn
          {...pickProps}
          title={msg.status.complete}
          topics={done}
          empty={msg.noTopicsDone}
          actions={<CloseButton onClick={toggleDone} title={msg.close} aria-label={msg.close} />}
        />
      )}
      <div
        className="test-setup"
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const id = e.dataTransfer.getData(DRAG_TYPE);
          if (id) add(id);
        }}
      >
        <h2>{msg.testTopics}</h2>
        <div className={`test-drop${over ? ' over' : ''}`}>
          {topics.length ? (
            topics.map((t) => {
              const test = pointed.find((x) => x.id === t.id);
              // The pruned tree has no points: take the full topic.
              const full = index.get(t.id)?.node ?? t;
              const points = full.children;
              const skip = setup.skip[t.id] ?? [];
              const isOpen = open.has(t.id);
              return (
                <div key={t.id} className="test-topic">
                  <div
                    className={`test-topic-row${t.course ? ' course' : ''}${isOpen ? ' open' : ''}`}
                    onClick={() => toggleOpen(t.id)}
                    title={msg.pointsHint}
                  >
                    <span>
                      <IconChevronRight size={12} className={`chevron${isOpen ? ' open' : ''}`} />
                      {t.course && <span className="course-star" title={msg.course[t.course]}><IconStarFilled size={11} /></span>}
                      {t.title}
                    </span>
                    <span className="muted">
                      {test ? msg.testTopicCounts(levelCounts(test), test.match?.rounds.length ?? 0) : '…'}
                      {skip.length > 0 && ` · ${msg.pointsOf(points.length - skip.length, points.length)}`}
                    </span>
                    <CloseButton
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(t.id);
                      }}
                      title={msg.remove}
                      aria-label={msg.remove}
                    />
                  </div>
                  {isOpen && (
                    <PointPicker
                      topic={full}
                      test={tests[t.id]}
                      pointStats={pointStats}
                      scores={scores}
                      skip={skip}
                      onChange={(ids) => setSkip(t.id, ids)}
                    />
                  )}
                </div>
              );
            })
          ) : (
            <span className="muted">{msg.dropTopics}</span>
          )}
        </div>
        {error && <p className="error" onClick={() => setError(null)}>{msg.requestFailed(error)}</p>}
        <div className="test-options">
          <div className="test-levels" title={msg.levelsHint}>
            <span className="eyebrow">{msg.levels}</span>
            {TEST_LEVELS.map((l) => (
              <Checkbox
                key={l}
                checked={setup.levels.includes(l)}
                onChange={() => toggleLevel(l)}
                label={<LevelBadge level={l} />}
              />
            ))}
          </div>
          <Checkbox
            title={msg.unsolvedHint}
            checked={setup.unsolved}
            onChange={() => setSetup((s) => ({ ...s, unsolved: !s.unsolved }))}
            label={msg.unsolvedOnly}
          />
          <div className="test-counts">
            <label>
              {msg.questions}
              <NumberInput
                w={72}
                min={0}
                max={maxQuestions}
                value={setup.questions}
                onChange={(v) => setSetup((s) => ({ ...s, questions: Number(v) || 0 }))}
              />
              <span className="muted">{msg.max(maxQuestions)}</span>
            </label>
            <label>
              {msg.visualRounds}
              <NumberInput
                w={72}
                min={0}
                max={maxRounds}
                value={setup.rounds}
                onChange={(v) => setSetup((s) => ({ ...s, rounds: Number(v) || 0 }))}
              />
              <span className="muted">{msg.max(maxRounds)}</span>
            </label>
          </div>
        </div>
        <div className="test-foot">
          <span className="muted">{msg.startSummary(qCount, rCount)}</span>
          <Button size="sm" rightSection={<IconPlayerPlay size={14} />} onClick={start} loading={starting} disabled={!ready || qCount + rCount === 0}>
            {msg.start}
          </Button>
        </div>
      </div>
    </div>
  );
}
