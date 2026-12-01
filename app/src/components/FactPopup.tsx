import { useEffect, useState } from 'react';
import { api } from '../api';
import { useLang } from '../i18n';
import type { RandomFact } from '../types';

/** Random fact shown once on every app load; failures just mean no popup. */
export default function FactPopup() {
  const { lang, t } = useLang();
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
        <h3>{t.randomFact}</h3>
        <div className="fact-topic muted">
          <span className={`badge ${fact.level}`}>{t.factLevel[fact.level]}</span> {fact.title[lang]}
        </div>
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
