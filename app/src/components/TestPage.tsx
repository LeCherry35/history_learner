import { useState } from 'react';
import { trText, useLang } from '../i18n';
import type { MixedQuestion } from '../testMix';
import type { Answer } from '../types';

export type QuizMode = 'end' | 'instant';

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
              <span className={`badge level-${q.level}`}>{t.level[q.level]}</span> {topicTitle(q)}
            </div>
            <div className="test-q">
              <span>{i + 1}. {tr(q.q)}</span>
              {verdict && <span className={`test-verdict ${verdict}`}>{t.verdict[verdict]}</span>}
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
                  {tr(opt)}
                </label>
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
              <span className="correct">✓ {right}</span>
              <span className="wrong">✗ {answered - right}</span>
              <span className="unanswered">— {questions.length - answered}</span>
            </span>
            <button className={onNext ? 'ghost' : ''} onClick={onRetry}>{t.retry}</button>
            {onNext && <button onClick={onNext}>{t.nextConnections}</button>}
          </>
        ) : (
          <>
            <span className="muted">
              {locked.size > 0 && t.rightSoFar(lockedRight, locked.size)}{t.answered(answered, questions.length)}
            </span>
            <button onClick={check} disabled={answered === 0}>{t.check}</button>
          </>
        )}
      </div>
    </>
  );
}
