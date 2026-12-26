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
import { useBlocks } from './use-blocks';
import { useClosures } from './use-closures';
import { useDay } from './use-day';
import { useDayChanges } from './use-day-changes';
import { useSaveWeek } from './use-save-week';
import { useWindowPanel } from './use-window-panel';
import { toRows } from './week-rows';
import { WeekTab } from './week-tab';

interface ScheduleScreenProps {
  week: Week;
  /** Only the owner changes the schedule. The staff reads it. */
  canEdit: boolean;
  /** The date of the address of the page, as it came. */
  linkedDate?: string | string[];
}

/** Holds what was typed in both tabs, which is lost when it lives inside one of them. */
export function ScheduleScreen({ week, canEdit, linkedDate }: ScheduleScreenProps) {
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
  const isDayOpen = openTab === 'day';
  const closing = useClosures({ isShown: isDayOpen, reloadDay: read.reload, notify });
  const blocking = useBlocks({ isShown: isDayOpen, replaceDay: read.replace, notify });
  const changes = useDayChanges({
    // The alert of the vacancies also blocks times.
    replace: (day) => {
      read.replace(day);
      blocking.list.reload();
    },
    reload: read.reload,
    notify,
  });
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
        {canEdit && (
          <Button
            disabled={!isReady}
            saving={saving.isSaving}
            onClick={() => void saving.save().then(read.reload)}
          >
            Salvar agenda
          </Button>
        )}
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
                canEdit={canEdit}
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
                canEdit={canEdit}
                date={date}
                typedDate={typedDate}
                onDateChange={changeDate}
                read={read}
                changes={changes}
                closing={closing}
                blocking={blocking}
              />
            ),
          },
        ]}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
