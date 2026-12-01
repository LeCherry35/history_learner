import { useState } from 'react';
import { LEVEL_LABELS, type MixedQuestion } from '../testMix';

export type QuizMode = 'end' | 'instant';

interface Props {
  questions: MixedQuestion[];
  /** `end`: judged on Check; `instant`: each question is judged and locked once answered. */
  mode: QuizMode;
  /** Reshuffles and restarts the quiz. */
  onRetry: () => void;
  /** Opens the visual block; shown after Check when there is one. */
  onNext?: () => void;
}

const VERDICT = {
  correct: '✓ Correct',
  wrong: '✗ Wrong',
  unanswered: '— Not answered',
} as const;

export default function TestPage({ questions, mode, onRetry, onNext }: Props) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [checked, setChecked] = useState(false);

  const answered = Object.keys(picked).length;
  const right = questions.filter((q, i) => picked[i] === q.answer).length;
  const lockedRight = questions.filter((q, i) => locked.has(i) && picked[i] === q.answer).length;

  const pick = (i: number, j: number) => {
    setPicked({ ...picked, [i]: j });
    if (mode === 'instant') setLocked(new Set(locked).add(i));
  };

  return (
    <>
      {questions.map((q, i) => {
        const revealed = checked || locked.has(i);
        const verdict = !revealed ? null : picked[i] === undefined ? 'unanswered' : picked[i] === q.answer ? 'correct' : 'wrong';
        return (
          <div key={i} className={`test-card ${verdict ?? ''}`}>
            <div className="test-topic">
              <span className={`badge level-${q.level}`}>{LEVEL_LABELS[q.level]}</span> {q.topic}
            </div>
            <div className="test-q">
              <span>{i + 1}. {q.q}</span>
              {verdict && <span className={`test-verdict ${verdict}`}>{VERDICT[verdict]}</span>}
            </div>
            {q.options.map((opt, j) => {
              const state = !revealed ? '' : j === q.answer ? 'right' : picked[i] === j ? 'wrong' : '';
              return (
                <label key={j} className={`test-option ${state}`}>
                  <input
                    type="radio"
                    name={`q${i}`}
                    checked={picked[i] === j}
                    disabled={revealed}
                    onChange={() => pick(i, j)}
                  />
                  {opt}
                </label>
              );
            })}
            {revealed && q.explain && <div className="test-explain">{q.explain}</div>}
          </div>
        );
      })}

      <div className="test-foot">
        {checked ? (
          <>
            <span className="test-score">{right} / {questions.length}</span>
            <span className="test-summary">
              <span className="correct">✓ {right}</span>
              <span className="wrong">✗ {answered - right}</span>
              <span className="unanswered">— {questions.length - answered}</span>
            </span>
            <button className={onNext ? 'ghost' : ''} onClick={onRetry}>Retry</button>
            {onNext && <button onClick={onNext}>Next: Connections →</button>}
          </>
        ) : (
          <>
            <span className="muted">
              {locked.size > 0 && `Right ${lockedRight} of ${locked.size} · `}Answered {answered} / {questions.length}
            </span>
            <button onClick={() => setChecked(true)} disabled={answered === 0}>Check</button>
          </>
        )}
      </div>
    </>
  );
}
