'use client';

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Tabs } from '../../../components/tabs/tabs';
import { Toast } from '../../../components/toast/toast';
import { useIsReady } from '../../../lib/use-is-ready';
import { DayTab } from './day-tab';
import { isDate } from './format-date';
import { ScheduleHeader } from './schedule-header';
import styles from './schedule.module.css';
import type { Week } from './schedule';
import { UnchangedDates } from './unchanged-dates';
import { useDay } from './use-day';
import { useDayChanges } from './use-day-changes';
import { useSaveWeek } from './use-save-week';
import { useWindowPanel } from './use-window-panel';
import { toRows } from './week-rows';
import { WeekTab } from './week-tab';

interface ScheduleScreenProps {
  week: Week;
  /** The date of the address of the page, as it came. */
  linkedDate?: string | string[];
}

/** Holds what was typed in both tabs, which is lost when it lives inside one of them. */
export function ScheduleScreen({ week, linkedDate }: ScheduleScreenProps) {
  const [rows, setRows] = useState(() => toRows(week.windows));
  const [minLeadHours, setMinLeadHours] = useState(week.minLeadHours);
  const [openTab, setOpenTab] = useState(linkedDate === undefined ? 'week' : 'day');
  const [date, setDate] = useState(() =>
    typeof linkedDate === 'string' && isDate(linkedDate) ? linkedDate : week.today,
  );
  const [typedDate, setTypedDate] = useState(date);
  const [toast, setToast] = useState<{ id: string; message: string } | null>(null);
  const notify = (message: string | null) =>
    setToast(message === null ? null : { id: crypto.randomUUID(), message });
  const read = useDay(date, openTab === 'day');
  const changes = useDayChanges({ replace: read.replace, reload: read.reload, notify });
  const windowPanel = useWindowPanel(rows, setRows);
  const saving = useSaveWeek({ rows, setRows, minLeadHours, notify });
  const isReady = useIsReady();
  const { refusal } = saving;

  function changeDate(typed: string): void {
    setTypedDate(typed);
    // The field gives nothing while one of its parts is missing.
    if (isDate(typed)) setDate(typed);
  }

  /** From the notice of dates, which leaves with the link that had the focus. */
  function openDate(linked: string): void {
    flushSync(() => {
      changeDate(linked);
      setOpenTab('day');
    });
    document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  return (
    <div className={styles.page}>
      <ScheduleHeader>
        <Button
          disabled={!isReady}
          saving={saving.isSaving}
          onClick={() => void saving.save().then(read.reload)}
        >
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
      <UnchangedDates
        dates={saving.unchangedDates}
        onDismiss={saving.dismissDates}
        onOpenDate={openDate}
      />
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
          {
            id: 'day',
            label: 'Por data',
            content: (
              <DayTab
                date={date}
                typedDate={typedDate}
                onDateChange={changeDate}
                read={read}
                changes={changes}
              />
            ),
          },
        ]}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
