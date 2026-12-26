'use client';

import { useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Tabs } from '../../../components/tabs/tabs';
import { Toast } from '../../../components/toast/toast';
import { useIsReady } from '../../../lib/use-is-ready';
import { ScheduleHeader } from './schedule-header';
import styles from './schedule.module.css';
import type { Week } from './schedule';
import { UnchangedDates } from './unchanged-dates';
import { useSaveWeek } from './use-save-week';
import { useWindowPanel } from './use-window-panel';
import { toRows } from './week-rows';
import { WeekTab } from './week-tab';

/** Holds what was typed in both tabs, which is lost when it lives inside one of them. */
export function ScheduleScreen({ week }: { week: Week }) {
  const [rows, setRows] = useState(() => toRows(week.windows));
  const [minLeadHours, setMinLeadHours] = useState(week.minLeadHours);
  const [openTab, setOpenTab] = useState('week');
  const windowPanel = useWindowPanel(rows, setRows);
  const saving = useSaveWeek({ rows, setRows, minLeadHours });
  const isReady = useIsReady();
  const { refusal } = saving;

  return (
    <div className={styles.page}>
      <ScheduleHeader>
        <Button disabled={!isReady} saving={saving.isSaving} onClick={() => void saving.save()}>
          Salvar agenda
        </Button>
      </ScheduleHeader>
      {refusal && (
        <Alert tone="error" title={refusal.title}>
          {refusal.lines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </Alert>
      )}
      <UnchangedDates dates={saving.unchangedDates} onDismiss={saving.dismissDates} />
      <Tabs
        label="Partes da agenda"
        openId={openTab}
        onOpen={setOpenTab}
        tabs={[
          {
            id: 'week',
            label: 'Semana padrão',
            content: (
              <WeekTab
                rows={rows}
                onRowsChange={setRows}
                windowPanel={windowPanel}
                minLeadHours={minLeadHours}
                onMinLeadHoursChange={setMinLeadHours}
              />
            ),
          },
          { id: 'day', label: 'Por data', content: null },
        ]}
      />
      <Toast toast={saving.toast} onDismiss={saving.dismissToast} />
    </div>
  );
}
