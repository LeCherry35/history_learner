import { useEffect, useMemo, useState, type CSSProperties, type DragEvent } from 'react';
import { ActionIcon, Button } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconCheck, IconFlag, IconRefresh, IconStar, IconStarFilled, IconX } from '@tabler/icons-react';
import type { Answer, MatchRound, TestLevel } from '../types';
import { trText, useLang } from '../i18n';
import { isKind, shuffle } from '../testMix';
import { useWikiThumbs } from '../wikiThumbs';
import { levelPalette } from '../progress';

interface Props {
  rounds: MatchRound[];
  /** Card or slot text → English Wikipedia page title. */
  wiki: Record<string, string>;
  onBack: () => void;
  /** Gets the placed cards of a round when it is checked; cards left in the pool are not sent. */
  onAnswer: (answers: Answer[]) => void;
}

const CARD_TYPE = 'application/x-learner-card';
/** Pool position: a card not placed in any slot. */
const POOL = -1;

interface RoundState {
  /** Card order in the pool (shuffled). */
  cards: string[];
  /** Card → slot index, or POOL. */
  place: Record<string, number>;
  checked: boolean;
}

function newRound(r: MatchRound): RoundState {
  const cards = shuffle([...r.slots.flatMap((s) => s.answers), ...(r.decoys ?? [])]);
  return { cards, place: Object.fromEntries(cards.map((c) => [c, POOL])), checked: false };
}

const correctCount = (r: MatchRound, s: RoundState) =>
  r.slots.reduce((n, slot, i) => n + slot.answers.filter((a) => s.place[a] === i).length, 0);
const totalOf = (r: MatchRound) => r.slots.reduce((n, s) => n + s.answers.length, 0);
const starsFor = (score: number, total: number) => (score === total ? 3 : score / total >= 0.7 ? 2 : 1);

/** `n` filled stars, then empty ones up to `of`. */
function Stars({ n, of = n, size }: { n: number; of?: number; size: number }) {
  return (
    <span className="stars">
      {Array.from({ length: of }, (_, i) => (i < n ? <IconStarFilled key={i} size={size} /> : <IconStar key={i} size={size} />))}
    </span>
  );
}

/** Difficulty of a slot: a dot in its colour (`--easy`/`--medium`/`--hard`). */
function LevelDot({ level }: { level: TestLevel }) {
  const { t } = useLang();
  return <span className="dot level-dot" style={{ background: `var(--${level})` }} title={t.level[level]} />;
}

function Avatar({ text, src, size }: { text: string; src?: string | null; size: number }) {
  const style: CSSProperties = { width: size, height: size };
  if (src) return <img className="match-avatar" src={src} alt="" style={style} draggable={false} />;
  const initials = text.split(/\s+/).filter((w) => /^\p{Lu}/u.test(w)).slice(0, 2).map((w) => w[0]).join('') || text[0];
  return (
    <span className="match-avatar initials" style={{ ...style, fontSize: size * 0.38 }}>
      {initials}
    </span>
  );
}

function Confetti() {
  const palette = levelPalette();
  const bits = useMemo(
    () => Array.from({ length: 60 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      background: palette[i % palette.length],
      animationDelay: `${Math.random() * 0.4}s`,
      animationDuration: `${1.4 + Math.random() * 1.2}s`,
      transform: `rotate(${Math.random() * 360}deg)`,
    })),
    [],
  );
  return (
    <div className="confetti" aria-hidden>
      {bits.map((style, i) => <span key={i} style={style} />)}
    </div>
  );
}

export default function MatchTest({ rounds, wiki, onBack, onAnswer }: Props) {
  const { lang, t } = useLang();
  const [states, setStates] = useState<RoundState[]>(() => rounds.map(newRound));
  const [idx, setIdx] = useState(0);
  const [over, setOver] = useState<number | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
  const [party, setParty] = useState(0);

  const thumbs = useWikiThumbs(Object.values(wiki));
  const titleOf = (r: MatchRound) => (isKind(r.kind) ? t.kinds[r.kind].title : trText(r.tr, lang, r.title));
  const hintOf = (r: MatchRound) => (isKind(r.kind) ? t.kinds[r.kind].hint : r.hint && trText(r.tr, lang, r.hint));
  const pic = (text: string) => (wiki[text] ? thumbs[wiki[text]] : null);

  useEffect(() => {
    if (!party) return;
    const timer = setTimeout(() => setParty(0), 3000);
    return () => clearTimeout(timer);
  }, [party]);

  if (rounds.length === 0) return null;

  const finished = idx >= rounds.length;
  const round = rounds[Math.min(idx, rounds.length - 1)];
  const st = states[Math.min(idx, rounds.length - 1)];
  const tr = (text: string) => trText(round.tr, lang, text);
  const total = totalOf(round);
  /** Placed cards, noise cards included: a noise card in a box is a wrong answer. */
  const placedCount = st.cards.filter((c) => st.place[c] !== POOL).length;

  const update = (fn: (s: RoundState) => RoundState) =>
    setStates((all) => all.map((s, i) => (i === idx ? fn(s) : s)));

  const moveCard = (card: string, to: number) => {
    if (st.checked) return;
    update((s) => {
      const place = { ...s.place };
      if (to !== POOL) {
        const inSlot = s.cards.filter((c) => place[c] === to && c !== card);
        if (inSlot.length >= round.slots[to].answers.length) place[inSlot[inSlot.length - 1]] = POOL;
      }
      place[card] = to;
      return { ...s, place };
    });
    setPopped(card);
  };

  const dropProps = (target: number) => ({
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes(CARD_TYPE)) return;
      e.preventDefault();
      setOver(target);
    },
    onDragLeave: () => setOver((o) => (o === target ? null : o)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(null);
      // The dropped card remounts in its new place, so the old element never gets `dragend`.
      setDragging(null);
      const card = e.dataTransfer.getData(CARD_TYPE);
      if (card) moveCard(card, target);
    },
  });

  const check = () => {
    update((s) => ({ ...s, checked: true }));
    if (correctCount(round, st) === total) setParty((p) => p + 1);
    onAnswer(
      round.slots.flatMap((slot, i) => slot.answers.flatMap((card, k) =>
        st.place[card] === POOL ? [] : [{ id: slot.ids[k], correct: st.place[card] === i }],
      )),
    );
  };

  const renderCard = (card: string, slot: number) => {
    const ok = slot !== POOL && round.slots[slot].answers.includes(card);
    const state = st.checked && slot !== POOL ? (ok ? 'right' : 'wrong') : '';
    return (
      <div
        key={card}
        className={`match-card ${state} ${dragging === card ? 'dragging' : ''} ${popped === card ? 'pop' : ''}`}
        draggable={!st.checked}
        onDragStart={(e) => {
          e.dataTransfer.setData(CARD_TYPE, card);
          e.dataTransfer.effectAllowed = 'move';
          setDragging(card);
        }}
        onDragEnd={() => setDragging(null)}
        onAnimationEnd={() => setPopped((p) => (p === card ? null : p))}
        onClick={() => slot !== POOL && moveCard(card, POOL)}
        title={slot !== POOL && !st.checked ? t.clickToReturn : undefined}
      >
        <Avatar text={tr(card)} src={pic(card)} size={44} />
        <span>{tr(card)}</span>
        {state === 'right' && <span className="mark"><IconCheck size={16} stroke={2.5} /></span>}
        {state === 'wrong' && <span className="mark"><IconX size={16} stroke={2.5} /></span>}
      </div>
    );
  };

  const head = (
    <div className="test-head">
      <Button variant="subtle" color="gray" leftSection={<IconArrowLeft size={14} />} onClick={onBack}>{t.back}</Button>
      <h2>{t.connections}</h2>
      <div className="match-steps">
        {rounds.map((r, i) => {
          const s = states[i];
          return (
            <Button
              key={i}
              miw={34}
              px={8}
              variant={i === idx ? 'filled' : 'default'}
              onClick={() => setIdx(i)}
              title={titleOf(r)}
            >
              {s.checked ? <Stars n={starsFor(correctCount(r, s), totalOf(r))} size={11} /> : i + 1}
            </Button>
          );
        })}
        <ActionIcon size={30} variant={finished ? 'filled' : 'default'} color="dark" onClick={() => setIdx(rounds.length)} title={t.results} aria-label={t.results}>
          <IconFlag size={15} />
        </ActionIcon>
      </div>
    </div>
  );

  if (finished) {
    const sum = rounds.reduce((n, r, i) => n + correctCount(r, states[i]), 0);
    const max = rounds.reduce((n, r) => n + totalOf(r), 0);
    return (
      <div className="test-page">
        {head}
        <div className="match-final">
          <div className="match-final-score">{sum} / {max}</div>
          <div className="match-final-stars"><Stars n={starsFor(sum, max)} of={3} size={32} /></div>
          <ul>
            {rounds.map((r, i) => (
              <li key={i}>
                <span>{titleOf(r)}</span>
                <span>{states[i].checked ? `${correctCount(r, states[i])} / ${totalOf(r)}` : t.notChecked}</span>
              </li>
            ))}
          </ul>
          <Button size="sm" leftSection={<IconRefresh size={14} />} onClick={() => { setStates(rounds.map(newRound)); setIdx(0); }}>
            {t.playAgain}
          </Button>
        </div>
      </div>
    );
  }

  const score = correctCount(round, st);
  const pool = st.cards.filter((c) => st.place[c] === POOL);
  /** `dates` rounds are drawn as a timeline: slots ordered by year, evenly spaced on a line. */
  const timeline = round.kind === 'dates';
  const n = round.slots.length;
  const yearOf = (label: string) => parseInt(label.match(/\d+/)?.[0] ?? '0', 10);
  const byYear = round.slots.map((_, i) => i).sort((a, b) => yearOf(round.slots[a].label) - yearOf(round.slots[b].label));

  const slotBody = (i: number) => {
    const inSlot = st.cards.filter((c) => st.place[c] === i);
    const missing = st.checked ? round.slots[i].answers.filter((a) => st.place[a] !== i) : [];
    return (
      <>
        {inSlot.map((c) => renderCard(c, i))}
        {missing.map((a) => (
          <div key={a} className="match-card ghost-card">
            <Avatar text={tr(a)} src={pic(a)} size={44} />
            <span>{tr(a)}</span>
          </div>
        ))}
        {inSlot.length === 0 && missing.length === 0 && <span className="match-drop-hint">{t.dropHere}</span>}
      </>
    );
  };

  return (
    <div className="test-page match-page">
      {party > 0 && <Confetti key={party} />}
      {head}
      <div className="match-title">
        <h3>{titleOf(round)}</h3>
        {hintOf(round) && <span className="muted">{hintOf(round)}</span>}
      </div>
      <div className="match-progress"><div style={{ width: `${(placedCount / total) * 100}%` }} /></div>

      <div className={`match-pool ${over === POOL ? 'over' : ''}`} {...dropProps(POOL)}>
        {pool.length ? pool.map((c) => renderCard(c, POOL)) : <span className="muted">{t.allPlaced}</span>}
      </div>

      {timeline ? (
        <div className="match-timeline" style={{ gridTemplateColumns: `repeat(${n * 2}, minmax(0, 1fr))` }}>
          <div className="tl-line" />
          {byYear.map((i, pos) => {
            const span = Math.min(4, n * 2);
            const start = Math.max(1, Math.min(pos * 2, n * 2 + 1 - span));
            const up = pos % 2 === 0;
            return (
              <div
                key={i}
                className={`tl-item ${up ? 'up' : 'down'}`}
                style={{
                  '--box-col': `${start} / span ${span}`,
                  '--box-row': up ? '1' : '3',
                  '--mark-col': `${pos * 2 + 1} / span 2`,
                } as CSSProperties}
              >
                <div className="tl-mark">
                  <span className="tl-year">
                    <LevelDot level={round.slots[i].level} /> {tr(round.slots[i].label)}
                  </span>
                </div>
                <div className={`tl-box ${over === i ? 'over' : ''}`} {...dropProps(i)}>{slotBody(i)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="match-slots">
          {round.slots.map((slot, i) => {
            const bg = pic(slot.label);
            return (
              <div key={i} className={`match-slot ${over === i ? 'over' : ''}`} {...dropProps(i)}>
                <div className="match-slot-head">
                  {bg ? <img src={bg} alt="" draggable={false} /> : <Avatar text={tr(slot.label)} size={36} />}
                  <span>{tr(slot.label)}</span>
                  <LevelDot level={slot.level} />
                  <span className="match-cap">
                    {st.cards.filter((c) => st.place[c] === i).length}/{slot.answers.length}
                  </span>
                </div>
                <div className="match-slot-body">{slotBody(i)}</div>
              </div>
            );
          })}
        </div>
      )}

      <div className="test-foot">
        {st.checked ? (
          <>
            <span className="test-score">
              {score} / {total} <Stars n={starsFor(score, total)} size={16} />
            </span>
            <Button size="sm" variant="default" leftSection={<IconRefresh size={14} />} onClick={() => update(() => newRound(round))}>
              {t.retryRound}
            </Button>
            <Button
              size="sm"
              rightSection={idx + 1 < rounds.length ? <IconArrowRight size={14} /> : <IconFlag size={14} />}
              onClick={() => setIdx(idx + 1)}
            >
              {idx + 1 < rounds.length ? t.nextRound : t.toResults}
            </Button>
          </>
        ) : (
          <>
            <span className="muted">{t.placed(placedCount, total)}</span>
            <Button size="sm" onClick={check} disabled={placedCount === 0}>{t.check}</Button>
          </>
        )}
      </div>
    </div>
  );
}
