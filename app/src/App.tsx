import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, SegmentedControl } from '@mantine/core';
import { IconChecklist } from '@tabler/icons-react';
import { api } from './api';
import { useLang } from './i18n';
import { LANGS, type Answer, type Lang, type Film, type ProgramNode, type PointStats, type ProgressState, type Scores, type Status } from './types';
import ExplorerTree from './components/ExplorerTree';
import Board from './components/Board';
import NotesPanel from './components/NotesPanel';
import TestsPage from './components/TestsPage';
import FactPopup from './components/FactPopup';
import { overallProgress, progressBackground } from './progress';

export interface IndexEntry {
  node: ProgramNode;
  parent: ProgramNode | null;
  /** Titles of ancestors, outermost first. */
  path: string[];
}

export type Index = Map<string, IndexEntry>;

function buildIndex(roots: ProgramNode[]): Index {
  const map: Index = new Map();
  const walk = (node: ProgramNode, parent: ProgramNode | null, path: string[]) => {
    map.set(node.id, { node, parent, path });
    node.children.forEach((c) => walk(c, node, [...path, node.title]));
  };
  roots.forEach((r) => walk(r, null, []));
  return map;
}

/** The topic id a node belongs to (itself for topics, parent for points). */
export function topicIdOf(index: Index, id: string): string | null {
  const e = index.get(id);
  if (!e) return null;
  if (e.node.level === 'topic') return id;
  if (e.node.level === 'point') return e.parent?.id ?? null;
  return null;
}

const TESTS_HASH = '#/tests';
const onTestsPage = () => location.hash === TESTS_HASH;

export default function App() {
  const { lang, t, setLang } = useLang();
  const [program, setProgram] = useState<ProgramNode[]>([]);
  const [films, setFilms] = useState<Map<string, Film>>(new Map());
  const [progress, setProgress] = useState<ProgressState>({ items: {} });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testIds, setTestIds] = useState<Set<string>>(new Set());
  const [scores, setScores] = useState<Scores>({});
  const [pointStats, setPointStats] = useState<PointStats>({});
  const [testsOpen, setTestsOpen] = useState(onTestsPage);

  useEffect(() => {
    const onHash = () => setTestsOpen(onTestsPage());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openTests = (open: boolean) => {
    location.hash = open ? TESTS_HASH : '';
  };

  const reload = useCallback(async () => {
    try {
      const [s, ids, sc, ps] = await Promise.all([api.progress(), api.tests(), api.scores(), api.pointStats()]);
      setProgress(s);
      setTestIds(new Set(ids));
      setScores(sc);
      setPointStats(ps);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // On a language change the old tree stays until the new one arrives, so nothing unmounts.
  useEffect(() => {
    let alive = true;
    Promise.all([api.program(lang), api.films(lang)]).then(
      ([p, f]) => {
        if (!alive) return;
        setProgram(p);
        setFilms(new Map(f.map((x) => [x.id, x])));
      },
      (e) => alive && setError(String(e)),
    );
    return () => {
      alive = false;
    };
  }, [lang]);

  const index = useMemo(() => buildIndex(program), [program]);

  const overall = useMemo(() => overallProgress(program, scores), [program, scores]);

  const run = async (call: () => Promise<ProgressState>) => {
    try {
      setProgress(await call());
    } catch (e) {
      setError(String(e));
      reload();
    }
  };

  const move = (id: string, status: Status | null, order?: number) => run(() => api.move(id, status, order));

  const answer = (answers: Answer[]) => {
    if (!answers.length) return;
    api
      .answer(answers)
      .then(async (sc) => {
        setScores(sc);
        setPointStats(await api.pointStats());
      })
      .catch((e) => setError(String(e)));
  };

  /** Removing a point from the board removes its whole topic (a point can't be "not started" alone). */
  const removeFromBoard = (id: string) => {
    const level = index.get(id)?.node.level;
    move(level === 'point' ? topicIdOf(index, id)! : id, null);
  };

  const selected = selectedId ? index.get(selectedId) : undefined;

  return (
    <div className="app">
      <header className="topbar" style={{ background: progressBackground(overall.pct) }} title={t.progressTitle(overall)}>
        <span className="logo">Learner</span>
        {error && (
          <span className="error" onClick={() => setError(null)} title={t.dismiss}>
            {t.requestFailed(error)}
          </span>
        )}
        <div className="topbar-actions">
          <Button
            variant={testsOpen ? 'filled' : 'default'}
            leftSection={<IconChecklist size={16} stroke={1.75} />}
            onClick={() => openTests(!testsOpen)}
          >
            {t.tests}
          </Button>
          <SegmentedControl
            aria-label={t.language}
            title={t.language}
            value={lang}
            onChange={(l) => setLang(l as Lang)}
            data={LANGS.map((l) => ({ value: l, label: l.toUpperCase() }))}
          />
        </div>
      </header>
      <FactPopup />
      {testsOpen ? (
        <TestsPage program={program} index={index} progress={progress} scores={scores} pointStats={pointStats} testIds={testIds} onAnswer={answer} />
      ) : (
      <div className="main">
        <ExplorerTree
          roots={program}
          progress={progress}
          scores={scores}
          pointStats={pointStats}
          tinted
          selectedId={selectedId}
          onSelect={setSelectedId}
          onDropBack={removeFromBoard}
        />
        <Board index={index} progress={progress} scores={scores} pointStats={pointStats} selectedId={selectedId} onSelect={setSelectedId} onMove={move} />
        {selected && (
          <NotesPanel
            key={selected.node.id}
            entry={selected}
            progress={progress}
            scores={scores}
            pointStats={pointStats}
            testIds={testIds}
            films={films}
            onSelect={setSelectedId}
            onClose={() => setSelectedId(null)}
            onAdd={(text) => run(() => api.addNote(selected.node.id, text))}
            onEdit={(noteId, text) => run(() => api.editNote(selected.node.id, noteId, text))}
            onDelete={(noteId) => run(() => api.deleteNote(selected.node.id, noteId))}
          />
        )}
      </div>
      )}
    </div>
  );
}
