import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { IconButton } from '../../../components/icon-button/icon-button';
import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import { ScheduleEditor } from '../../../components/schedule-editor/schedule-editor';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { LeadTime } from './lead-time';
import styles from './schedule.module.css';
import type { WindowPanelControl } from './use-window-panel';
import { WEEKDAYS } from './week-rows';
import { WindowForm } from './window-form';

interface WeekTabProps {
  canEdit: boolean;
  rows: ScheduleRow[];
  onRowsChange(rows: ScheduleRow[]): void;
  minLeadHours: number;
  onMinLeadHoursChange(hours: number): void;
  windowPanel: WindowPanelControl;
}

export function WeekTab(props: WeekTabProps) {
  const { canEdit, rows, onRowsChange, minLeadHours, onMinLeadHoursChange, windowPanel } = props;
  const { panel, open, addButton } = windowPanel;

  return (
    <div className={styles.panel}>
      <Card
        title="Vagas por semana"
        actions={
          canEdit && (
            <Button
              ref={addButton}
              variant="outline"
              icon={<Plus />}
              onClick={(event) => open('add', event)}
            >
              Novo horário
            </Button>
          )
        }
      >
        {rows.length === 0 ? (
          <EmptyWeek />
        ) : (
          <ScheduleEditor
            label="Vagas por semana"
            columns={WEEKDAYS}
            rows={rows}
            readOnly={!canEdit}
            onCapacityChange={(rowId, day, capacity) =>
              onRowsChange(changeCapacity(rows, rowId, day, capacity))
            }
            rowActions={
              canEdit
                ? (row) => (
                    <>
                      <IconButton
                        label={`Editar ${row.label}`}
                        icon={<Pencil />}
                        onClick={(event) => open('edit', event, row)}
                      />
                      <IconButton
                        label={`Remover ${row.label}`}
                        icon={<Trash2 />}
                        onClick={(event) => open('remove', event, row)}
                      />
                    </>
                  )
                : undefined
            }
          />
        )}
        {panel && (
          <WindowForm
            key={`${panel.action} ${panel.row?.id}`}
            panel={panel}
            control={windowPanel}
          />
        )}
      </Card>
      <div className={styles.cards}>
        <LeadTime hours={minLeadHours} onChange={canEdit ? onMinLeadHoursChange : undefined} />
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
