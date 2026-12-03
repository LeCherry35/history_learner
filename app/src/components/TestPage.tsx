import { useState, type ReactNode } from 'react';
import { Badge, Button, Radio } from '@mantine/core';
import { IconArrowRight, IconCheck, IconMinus, IconRefresh, IconX } from '@tabler/icons-react';
import { trText, useLang } from '../i18n';
import { difficultyStyle } from '../progress';
import type { MixedQuestion } from '../testMix';
import ReportButton from './ReportButton';
import type { Answer, TestLevel } from '../types';

export type QuizMode = 'end' | 'instant';

/** Badge of a question level, in its difficulty colour (`progress/`). */
export function LevelBadge({ level }: { level: TestLevel }) {
  const { t } = useLang();
  return <Badge variant="filled" style={difficultyStyle(level)}>{t.level[level]}</Badge>;
}

const VERDICT: Record<'correct' | 'wrong' | 'unanswered', { color: string; icon: ReactNode }> = {
  correct: { color: 'var(--success)', icon: <IconCheck size={12} stroke={2.5} /> },
  wrong: { color: 'red', icon: <IconX size={12} stroke={2.5} /> },
  unanswered: { color: 'gray', icon: <IconMinus size={12} stroke={2.5} /> },
};

interface Props {
  questions: MixedQuestion[];
  /** `end`: judged on Check; `instant`: each question is judged and locked once answered. */
  mode: QuizMode;
  topicTitle: (q: MixedQuestion) => string;
  /** Reshuffles and restarts the quiz. */
  onRetry: () => void;
  /** Gets each answer once, when it is judged. */
  onAnswer: (answers: Answer[]) => void;
  /** Opens the visual block; shown after Check when there is one. */
  onNext?: () => void;
}

export default function TestPage({ questions, mode, topicTitle, onRetry, onAnswer, onNext }: Props) {
  const { lang, t } = useLang();
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState(false);

  const answered = Object.keys(picked).length;
  const right = questions.filter((q, i) => picked[i] === q.answer).length;
  const lockedRight = questions.filter((q, i) => locked.has(i) && picked[i] === q.answer).length;

  const pick = (i: number, j: number) => {
    setPicked({ ...picked, [i]: j });
    if (mode !== 'instant') return;
    setLocked(new Set(locked).add(i));
    onAnswer([{ id: questions[i].id, correct: j === questions[i].answer }]);
  };

  /** Locked questions were sent when answered. */
  const check = () => {
    setChecked(true);
    onAnswer(
      questions.flatMap((q, i) => (picked[i] === undefined || locked.has(i) ? [] : [{ id: q.id, correct: picked[i] === q.answer }])),
    );
  };

  return (
    <>
      {questions.map((q, i) => {
        const tr = (text: string) => trText(q.tr, lang, text);
        const revealed = checked || locked.has(i);
        const verdict = !revealed ? null : picked[i] === undefined ? 'unanswered' : picked[i] === q.answer ? 'correct' : 'wrong';
        return (
          <div key={i} className={`test-card ${verdict ?? ''}`}>
            <div className="test-topic">
              <LevelBadge level={q.level} /> {topicTitle(q)}
              <ReportButton id={q.id} className="push-right" />
            </div>
            <div className="test-q">
              <span>{i + 1}. {tr(q.q)}</span>
              {verdict && (
                <Badge color={VERDICT[verdict].color} leftSection={VERDICT[verdict].icon}>{t.verdict[verdict]}</Badge>
              )}
            </div>
            {q.options.map((opt, j) => {
              const state = !revealed ? '' : j === q.answer ? 'right' : picked[i] === j ? 'wrong' : '';
              return (
                // The whole row is one radio button: a click anywhere on it picks the option.
                <Radio.Card
                  key={j}
                  className={`test-option ${state}`}
                  name={`q${i}`}
                  checked={picked[i] === j}
                  disabled={revealed}
                  withBorder={false}
                  onClick={() => !revealed && picked[i] !== j && pick(i, j)}
                >
                  <Radio.Indicator size="xs" disabled={revealed} />
                  <span>{tr(opt)}</span>
                </Radio.Card>
              );
            })}
            {revealed && q.explain && <div className="test-explain">{tr(q.explain)}</div>}
          </div>
        );
      })}

      <div className="test-foot">
        {checked ? (
          <>
            <span className="test-score">{right} / {questions.length}</span>
            <span className="test-summary">
              <span className="correct">{VERDICT.correct.icon}{right}</span>
              <span className="wrong">{VERDICT.wrong.icon}{answered - right}</span>
              <span className="unanswered">{VERDICT.unanswered.icon}{questions.length - answered}</span>
            </span>
            <Button size="sm" variant={onNext ? 'default' : 'filled'} leftSection={<IconRefresh size={14} />} onClick={onRetry}>
              {t.retry}
            </Button>
            {onNext && (
              <Button size="sm" rightSection={<IconArrowRight size={14} />} onClick={onNext}>{t.nextConnections}</Button>
            )}
          </>
        ) : (
          <>
            <span className="muted">
              {locked.size > 0 && t.rightSoFar(lockedRight, locked.size)}{t.answered(answered, questions.length)}
            </span>
            <Button size="sm" onClick={check} disabled={answered === 0}>{t.check}</Button>
          </>
        )}
      </div>
    </>
  );
}
