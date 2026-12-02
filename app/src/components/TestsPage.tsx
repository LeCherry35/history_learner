import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Checkbox, CloseButton, NumberInput, SegmentedControl, Tooltip } from '@mantine/core';
import { IconArrowLeft, IconCheck, IconPlayerPlay, IconStarFilled } from '@tabler/icons-react';
import { api, DRAG_TYPE } from '../api';
import { TEST_LEVELS, type Answer, type MatchRound, type ProgramNode, type ProgressState, type Scores, type Status, type TestLevel, type TopicTest } from '../types';
import { buildRounds, filterLevels, filterUnsolved, mergeWiki, pickQuestions, roundGroupCount, type LoadedTest, type MixedQuestion } from '../testMix';
import { useLang } from '../i18n';
import { topicsOf } from '../progress';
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
  /** Topic ids that have a test. */
  testIds: Set<string>;
  /** Saves judged answers for scoring. */
  onAnswer: (answers: Answer[]) => void;
}

const SETUP_KEY = 'learner.testSetup';
const DEFAULT_SETUP: Setup = { topics: [], levels: TEST_LEVELS, questions: 10, rounds: 3, mode: 'end', unsolved: false, showDone: false };

interface Setup {
  topics: string[];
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

export default function TestsPage({ program, index, progress, scores, testIds, onAnswer: saveAnswers }: Props) {
  const { t: msg } = useLang();
  const [setup, setSetup] = useState<Setup>(loadSetup);
  const [tests, setTests] = useState<Record<string, TopicTest>>({});
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<MixedQuestion[]>([]);
  const [rounds, setRounds] = useState<MatchRound[]>([]);
  const [run, setRun] = useState(0);
  const [solved, setSolved] = useState<Set<string>>(new Set());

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
  const base = setup.unsolved ? filterUnsolved(chosen, solved) : chosen;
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
  const pickProps = { index, scores, testIds, picked, onAdd: (ids: string[]) => add(...ids) };
  const toggleDone = () => setSetup((s) => ({ ...s, showDone: !s.showDone }));
  const remove = (id: string) => setSetup((s) => ({ ...s, topics: s.topics.filter((t) => t !== id) }));
  const toggleLevel = (l: TestLevel) =>
    setSetup((s) => ({
      ...s,
      levels: s.levels.includes(l) ? s.levels.filter((x) => x !== l) : TEST_LEVELS.filter((x) => x === l || s.levels.includes(x)),
    }));

  const start = () => {
    const qs = pickQuestions(leveled, qCount);
    const rs = buildRounds(leveled, rCount);
    setQuestions(qs);
    setRounds(rs);
    setRun((r) => r + 1);
    setPhase(qs.length ? 'quiz' : 'match');
  };

  if (phase === 'match') {
    return <MatchTest key={run} rounds={rounds} wiki={mergeWiki(chosen)} onBack={() => setPhase('setup')} onAnswer={onAnswer} />;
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
        tinted
        selectedId={null}
        onSelect={() => {}}
        hint={msg.testTreeHint}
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
            topics.map((t) => (
              <div key={t.id} className={`test-topic-row${t.course ? ' course' : ''}`}>
                <span>
                  {t.course && <span className="course-star" title={msg.course[t.course]}><IconStarFilled size={11} /></span>}
                  {t.title}
                </span>
                <span className="muted">
                  {tests[t.id] ? msg.testTopicCounts(levelCounts(tests[t.id]), tests[t.id].match?.rounds.length ?? 0) : '…'}
                </span>
                <CloseButton onClick={() => remove(t.id)} title={msg.remove} aria-label={msg.remove} />
              </div>
            ))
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
          <Button size="sm" rightSection={<IconPlayerPlay size={14} />} onClick={start} disabled={!ready || qCount + rCount === 0}>
            {msg.start}
          </Button>
        </div>
      </div>
    </div>
  );
}
