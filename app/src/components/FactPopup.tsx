import { useEffect, useState } from 'react';
import { Button, Modal } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import { api } from '../api';
import { useLang } from '../i18n';
import type { RandomFact } from '../types';
import ReportButton from './ReportButton';

/** Random fact shown once on every app load; failures just mean no popup. */
export default function FactPopup() {
  const { lang, t } = useLang();
  const [fact, setFact] = useState<RandomFact | null>(null);
  const [open, setOpen] = useState(true);

  const next = () => api.randomFact().then(setFact, () => setFact(null));

  useEffect(() => {
    next();
  }, []);

  if (!fact) return null;

  return (
    <Modal.Root opened={open} onClose={() => setOpen(false)} centered size={480}>
      <Modal.Overlay backgroundOpacity={0.35} blur={2} />
      <Modal.Content classNames={{ content: 'fact-popup' }} radius="lg">
        <h3>{t.randomFact}</h3>
        <div className="fact-topic muted">{fact.title[lang]}</div>
        <p>{fact.tr[lang] ?? fact.text}</p>
        <div className="fact-actions">
          <ReportButton id={fact.id} className="push-left" />
          <Button variant="default" leftSection={<IconRefresh size={14} />} onClick={next}>
            {t.anotherFact}
          </Button>
          <Button onClick={() => setOpen(false)}>{t.close}</Button>
        </div>
      </Modal.Content>
    </Modal.Root>
  );
}
