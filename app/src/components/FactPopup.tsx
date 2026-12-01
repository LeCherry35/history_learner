import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { api } from '../api';
import { useLang } from '../i18n';
import { factColor } from '../progress';
import type { RandomFact } from '../types';

/** Background effects in the level's colour (`styles.css`, `.fx-*`); one is picked at random per fact. */
const EFFECTS = ['aurora', 'ring', 'shimmer', 'glow'] as const;
/** A random effect, other than `except`. */
const pickEffect = (except?: string) => {
  const pool = EFFECTS.filter((e) => e !== except);
  return pool[Math.floor(Math.random() * pool.length)];
};
/** How long a click plays the effect without hover, ms. */
const CLICK_PLAY = 2000;

/** Random fact shown once on every app load; failures just mean no popup. */
export default function FactPopup() {
  const { lang, t } = useLang();
  const [fact, setFact] = useState<RandomFact | null>(null);
  const [open, setOpen] = useState(true);
  const [effect, setEffect] = useState(() => pickEffect());
  /** The effect plays after a click, so it is seen without hover (touch). */
  const [on, setOn] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const play = (e: MouseEvent) => {
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button')) return;
    setEffect(pickEffect(effect));
    setOn(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOn(false), CLICK_PLAY);
  };

  const next = () =>
    api.randomFact().then(
      (f) => {
        setEffect(pickEffect());
        setFact(f);
      },
      () => setFact(null),
    );

  useEffect(() => {
    next();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!open || !fact) return null;

  return (
    <div className="fact-backdrop" onClick={() => setOpen(false)}>
      <div
        key={fact.text}
        className={`fact-popup fx-${effect}${on ? ' fx-on' : ''}`}
        style={{ '--lvl': factColor(fact.level) } as CSSProperties}
        onClick={play}
      >
        <h3>{t.randomFact}</h3>
        <div className="fact-topic muted">{fact.title[lang]}</div>
        <p>{fact.tr[lang] ?? fact.text}</p>
        <div className="fact-actions">
          <button className="ghost" onClick={next}>
            {t.anotherFact}
          </button>
          <button onClick={() => setOpen(false)}>{t.close}</button>
        </div>
      </div>
    </div>
  );
}
