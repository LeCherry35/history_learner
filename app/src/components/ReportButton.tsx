import { ActionIcon, Tooltip } from '@mantine/core';
import { IconFlag, IconFlagFilled } from '@tabler/icons-react';
import { useLang } from '../i18n';
import { useReports } from '../reports';

/** Flags a question or fact as wrong; a second click takes the flag off. */
export default function ReportButton({ id, className }: { id: string; className?: string }) {
  const { t } = useLang();
  const { isReported, toggle } = useReports();
  const on = isReported(id);
  const label = on ? t.reported : t.report;
  return (
    <Tooltip label={label} withArrow>
      <ActionIcon
        className={`report-btn ${on ? 'on' : ''} ${className ?? ''}`}
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={label}
        aria-pressed={on}
        onClick={() => toggle(id)}
      >
        {on ? <IconFlagFilled size={14} /> : <IconFlag size={14} />}
      </ActionIcon>
    </Tooltip>
  );
}
