import { useEffect, useState } from 'react';
import { api } from '../api';
import type { RandomFact } from '../types';

/** Random fact shown once on every app load; failures just mean no popup. */
export default function FactPopup() {
  const [fact, setFact] = useState<RandomFact | null>(null);
  const [open, setOpen] = useState(true);

  const next = () => api.randomFact().then(setFact, () => setFact(null));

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
      <div className="fact-popup" onClick={(e) => e.stopPropagation()}>
        <h3>Случайный факт</h3>
        <div className="fact-topic muted">
          <span className={`badge ${fact.level}`}>{fact.level === 'basic' ? 'Основы' : 'Глубже'}</span> {fact.title}
        </div>
        <p>{fact.text}</p>
        <div className="fact-actions">
          <button className="ghost" onClick={next}>
            Ещё факт
          </button>
          <button onClick={() => setOpen(false)}>Закрыть</button>
        </div>
      </div>
    </div>
  );
}
