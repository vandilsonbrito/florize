import { CalendarDays } from 'lucide-react';
import { Card } from '../../../components/card/card';
import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import { ScheduleEditor } from '../../../components/schedule-editor/schedule-editor';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { LeadTime } from './lead-time';
import styles from './schedule.module.css';
import { WEEKDAYS } from './week-rows';

interface WeekTabProps {
  rows: ScheduleRow[];
  onRowsChange(rows: ScheduleRow[]): void;
  minLeadHours: number;
  onMinLeadHoursChange(hours: number): void;
}

export function WeekTab({ rows, onRowsChange, minLeadHours, onMinLeadHoursChange }: WeekTabProps) {
  return (
    <div className={styles.panel}>
      <Card title="Vagas por semana">
        {rows.length === 0 ? (
          <EmptyWeek />
        ) : (
          <ScheduleEditor
            label="Vagas por semana"
            columns={WEEKDAYS}
            rows={rows}
            onCapacityChange={(rowId, day, capacity) =>
              onRowsChange(changeCapacity(rows, rowId, day, capacity))
            }
          />
        )}
      </Card>
      <div className={styles.cards}>
        <LeadTime hours={minLeadHours} onChange={onMinLeadHoursChange} />
      </div>
    </div>
  );
}

function EmptyWeek() {
  return (
    <ScreenState icon={<CalendarDays />} title="A semana ainda não tem horários" headingLevel={3}>
      Sem horários, a vitrine não recebe pedidos.
    </ScreenState>
  );
}

function changeCapacity(rows: ScheduleRow[], rowId: string, day: string, capacity: string) {
  return rows.map((row) =>
    row.id === rowId ? { ...row, cells: { ...row.cells, [day]: { capacity } } } : row,
  );
}
