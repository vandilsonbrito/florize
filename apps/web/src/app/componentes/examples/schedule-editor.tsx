'use client';

import { useState } from 'react';
import type {
  CapacityConflict,
  ScheduleRow,
} from '../../../components/schedule-editor/find-capacity-conflicts';
import { ScheduleEditor } from '../../../components/schedule-editor/schedule-editor';
import styles from './schedule-editor.module.css';

const THURSDAY = { id: 'thursday', label: 'qui.', accessibleLabel: 'quinta' };
const FRIDAY = { id: 'friday', label: 'sex.', accessibleLabel: 'sexta' };
const WEEK = [
  { id: 'monday', label: 'seg.', accessibleLabel: 'segunda' },
  { id: 'tuesday', label: 'ter.', accessibleLabel: 'terça' },
  { id: 'wednesday', label: 'qua.', accessibleLabel: 'quarta' },
  THURSDAY,
  FRIDAY,
  { id: 'saturday', label: 'sáb.', accessibleLabel: 'sábado' },
  { id: 'sunday', label: 'dom.', accessibleLabel: 'domingo' },
];

const DAY_ROWS: ScheduleRow[] = [
  { id: '10-12', label: '10h às 12h', cells: { friday: { capacity: '10', reserved: 7 } } },
  { id: '14-16', label: '14h às 16h', cells: { friday: { capacity: '8', reserved: 3 } } },
];

const READ_ONLY_ROWS: ScheduleRow[] = [
  {
    id: '10-12',
    label: '10h às 12h',
    cells: { thursday: { capacity: '10', reserved: 4 }, friday: { capacity: '10', reserved: 7 } },
  },
  {
    id: '14-16',
    label: '14h às 16h',
    cells: { thursday: { capacity: '8', reserved: 2 }, friday: null },
  },
];

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <h3 className={styles.title}>Semana padrão</h3>
      <WeekExample />
      <h3 className={styles.title}>Por data</h3>
      <DayExample />
      <h3 className={styles.title}>Só para ver</h3>
      <ScheduleEditor
        label="Agenda só para ver"
        columns={[THURSDAY, FRIDAY]}
        rows={READ_ONLY_ROWS}
        readOnly
      />
    </>
  );
}

function WeekExample() {
  const [rows, setRows] = useState([
    createWeekRow('8-10', '8h às 10h', '6'),
    createWeekRow('10-12', '10h às 12h', '10'),
  ]);

  return (
    <ScheduleEditor
      label="Vagas por semana"
      columns={WEEK}
      rows={rows}
      onCapacityChange={(...change) => setRows(changeCapacity(rows, ...change))}
    />
  );
}

function DayExample() {
  const [rows, setRows] = useState(DAY_ROWS);
  const [conflicts, setConflicts] = useState<CapacityConflict[]>([]);
  const messages = conflicts.map(({ rowId, capacity, reserved }) => {
    const time = rows.find(({ id }) => id === rowId)?.label;
    return `sexta, ${time}: ${capacity} vagas para ${reserved} reservados`;
  });

  return (
    <>
      <ScheduleEditor
        label="Vagas em 7 de maio"
        columns={[FRIDAY]}
        rows={rows}
        onCapacityChange={(...change) => setRows(changeCapacity(rows, ...change))}
        onConflictsChange={setConflicts}
      />
      <span role="status">{messages.join('; ') || 'Nenhum conflito'}</span>
    </>
  );
}

/** The shop is closed on Mondays. */
function createWeekRow(id: string, label: string, capacity: string): ScheduleRow {
  const cells = WEEK.map((day) => [day.id, day.id === 'monday' ? null : { capacity }]);
  return { id, label, cells: Object.fromEntries(cells) };
}

function changeCapacity(rows: ScheduleRow[], rowId: string, columnId: string, capacity: string) {
  return rows.map((row) =>
    row.id === rowId
      ? { ...row, cells: { ...row.cells, [columnId]: { ...row.cells[columnId], capacity } } }
      : row,
  );
}
