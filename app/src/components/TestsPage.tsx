import { useEffect, useMemo, useState } from 'react';
import { api, DRAG_TYPE } from '../api';
import { TEST_LEVELS, type MatchRound, type ProgramNode, type ProgressState, type TestLevel, type TopicTest } from '../types';
import { buildRounds, filterLevels, LEVEL_LABELS, mergeWiki, pickQuestions, roundGroupCount, type MixedQuestion } from '../testMix';
import ExplorerTree from './ExplorerTree';
import TestPage, { type QuizMode } from './TestPage';
import MatchTest from './MatchTest';

interface Props {
  program: ProgramNode[];
  progress: ProgressState;
  /** Topic ids that have a test. */
  testIds: Set<string>;
}

const SETUP_KEY = 'learner.testSetup';
const DEFAULT_SETUP: Setup = { topics: [], levels: TEST_LEVELS, questions: 10, rounds: 3, mode: 'end' };

interface Setup {
  topics: string[];
  levels: TestLevel[];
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

const topicsUnder = (n: ProgramNode): ProgramNode[] => (n.level === 'topic' ? [n] : n.children.flatMap(topicsUnder));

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

export default function TestsPage({ program, progress, testIds }: Props) {
  const [setup, setSetup] = useState<Setup>(loadSetup);
  const [tests, setTests] = useState<Record<string, TopicTest>>({});
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [questions, setQuestions] = useState<MixedQuestion[]>([]);
  const [rounds, setRounds] = useState<MatchRound[]>([]);
  const [run, setRun] = useState(0);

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

  const chosen = topics.map((t) => tests[t.id]).filter((t): t is TopicTest => !!t);
  const ready = chosen.length === topics.length && topics.length > 0;
  const leveled = filterLevels(chosen, setup.levels);
  const maxQuestions = leveled.reduce((n, t) => n + t.questions.length, 0);
  const maxRounds = roundGroupCount(chosen);
  const qCount = clamp(setup.questions, maxQuestions);
  const rCount = clamp(setup.rounds, maxRounds);

  const add = (id: string) => {
    const node = findNode(roots, id);
    if (!node) return;
    const ids = topicsUnder(node).map((n) => n.id).filter((t) => !setup.topics.includes(t));
    setSetup((s) => ({ ...s, topics: [...s.topics, ...ids] }));
  };
  const remove = (id: string) => setSetup((s) => ({ ...s, topics: s.topics.filter((t) => t !== id) }));
  const toggleLevel = (l: TestLevel) =>
    setSetup((s) => ({
      ...s,
      levels: s.levels.includes(l) ? s.levels.filter((x) => x !== l) : TEST_LEVELS.filter((x) => x === l || s.levels.includes(x)),
    }));

  const start = () => {
    const qs = pickQuestions(leveled, qCount);
    const rs = buildRounds(chosen, rCount);
    setQuestions(qs);
    setRounds(rs);
    setRun((r) => r + 1);
    setPhase(qs.length ? 'quiz' : 'match');
  };

  if (phase === 'match') {
    return <MatchTest key={run} rounds={rounds} wiki={mergeWiki(chosen)} onBack={() => setPhase('setup')} />;
  }

  if (phase === 'quiz') {
    return (
      <div className="test-page" key={run}>
        <div className="test-head">
          <button className="ghost" onClick={() => setPhase('setup')}>← Setup</button>
          <h2>Test: {chosen.length} topic{chosen.length > 1 ? 's' : ''}</h2>
          <div className="seg" title="When answers are checked">
            {(['end', 'instant'] as const).map((m) => (
              <button
                key={m}
                className={setup.mode === m ? '' : 'ghost'}
                onClick={() => setSetup((s) => ({ ...s, mode: m }))}
              >
                {m === 'end' ? 'Check at end' : 'Instant'}
              </button>
            ))}
          </div>
        </div>
        <TestPage
          questions={questions}
          mode={setup.mode}
          onRetry={start}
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
        selectedId={null}
        onSelect={() => {}}
        hint="Drag topics, periods or eras to the test"
      />
      <div className="test-setup">
        <h2>Test topics</h2>
        <div
          className={`test-drop${over ? ' over' : ''}`}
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
          {topics.length ? (
            topics.map((t) => (
              <div key={t.id} className="test-topic-row">
                <span>{t.title}</span>
                <span className="muted">
                  {tests[t.id] ? `${levelCounts(tests[t.id])} q · ${tests[t.id].match?.rounds.length ?? 0} visual` : '…'}
                </span>
                <button className="icon-btn" onClick={() => remove(t.id)} title="Remove">✕</button>
              </div>
            ))
          ) : (
            <span className="muted">Drop topics here</span>
          )}
        </div>
        {error && <p className="error" onClick={() => setError(null)}>{error}</p>}
        <div className="test-levels" title="Question difficulty (easy/medium/hard counts are shown per topic)">
          Levels
          {TEST_LEVELS.map((l) => (
            <label key={l}>
              <input type="checkbox" checked={setup.levels.includes(l)} onChange={() => toggleLevel(l)} />
              <span className={`badge level-${l}`}>{LEVEL_LABELS[l]}</span>
            </label>
          ))}
        </div>
        <div className="test-counts">
          <label>
            Questions
            <input
              type="number"
              min={0}
              max={maxQuestions}
              value={setup.questions}
              onChange={(e) => setSetup((s) => ({ ...s, questions: Number(e.target.value) }))}
            />
            <span className="muted">max {maxQuestions}</span>
          </label>
          <label>
            Visual rounds
            <input
              type="number"
              min={0}
              max={maxRounds}
              value={setup.rounds}
              onChange={(e) => setSetup((s) => ({ ...s, rounds: Number(e.target.value) }))}
            />
            <span className="muted">max {maxRounds}</span>
          </label>
        </div>
        <div className="test-foot">
          <span className="muted">{qCount} questions · {rCount} visual rounds</span>
          <button onClick={start} disabled={!ready || qCount + rCount === 0}>Start</button>
        </div>
      </div>
    </div>
  );
}
