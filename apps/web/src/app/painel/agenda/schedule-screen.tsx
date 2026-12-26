'use client';

import { useState } from 'react';
import { Tabs } from '../../../components/tabs/tabs';
import { ScheduleHeader } from './schedule-header';
import styles from './schedule.module.css';
import type { Week } from './schedule';
import { useWindowPanel } from './use-window-panel';
import { toRows } from './week-rows';
import { WeekTab } from './week-tab';

/** Holds what was typed in both tabs, which is lost when it lives inside one of them. */
export function ScheduleScreen({ week }: { week: Week }) {
  const [rows, setRows] = useState(() => toRows(week.windows));
  const [minLeadHours, setMinLeadHours] = useState(week.minLeadHours);
  const [openTab, setOpenTab] = useState('week');
  const windowPanel = useWindowPanel(rows, setRows);

  return (
    <div className={styles.page}>
      <ScheduleHeader />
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
    </div>
  );
}
