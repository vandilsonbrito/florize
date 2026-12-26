import { ScheduleEditor } from '../../../components/schedule-editor/schedule-editor';
import { Button } from '../../../components/button/button';
import { getWeekday } from './format-date';
import type { Day, DayWindow } from './schedule';
import type { useDayChanges } from './use-day-changes';
import { formatWindow } from '../../../lib/date-texts';
import { WEEKDAYS } from './week-rows';

interface DayWindowsProps {
  day: Day;
  readOnly: boolean;
  changes: ReturnType<typeof useDayChanges>;
}

/** The times of one date, in the grid of the week with a single column. */
export function DayWindows({ day, readOnly, changes }: DayWindowsProps) {
  const { date, windows } = day;
  const weekday = WEEKDAYS.find(({ id }) => id === getWeekday(date))!;
  const refused = changes.refusal?.date === date ? changes.refusal : null;
  const rows = windows.map((window) => ({
    id: window.id,
    label: nameRow(window),
    cells: {
      [weekday.id]: {
        capacity: changes.getTyped(date, window),
        reserved: window.reserved,
        isInvalid: refused?.isInvalid && refused.windowId === window.id,
      },
    },
  }));

  function renderSave(rowId: string) {
    const window = windows.find(({ id }) => id === rowId)!;
    if (changes.getTyped(date, window) === String(window.capacity)) return null;
    return (
      <Button variant="secondary" onClick={() => changes.save(date, window)}>
        Salvar<span className="visually-hidden"> vagas de {nameRow(window)}</span>
      </Button>
    );
  }

  return (
    <ScheduleEditor
      label="Horários da data"
      columns={[weekday]}
      rows={rows}
      readOnly={readOnly}
      onCapacityChange={(windowId, _, capacity) => changes.type(date, windowId, capacity)}
      rowActions={readOnly ? undefined : (row) => renderSave(row.id)}
    />
  );
}

function nameRow({ startsAt, endsAt, isBlocked }: DayWindow): string {
  return `${formatWindow(startsAt, endsAt)}${isBlocked ? ', bloqueado' : ''}`;
}
