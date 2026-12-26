import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';

/** A time of the week, as the api gives and takes it. */
export interface WeekWindow {
  /** From 0, sunday, to 6. */
  weekday: number;
  /** In the time of the store, as in "08:30". */
  startsAt: string;
  endsAt: string;
  capacity: number;
}

/** The columns of the grid, from monday to sunday. The id is the `weekday`. */
export const WEEKDAYS = [
  { id: '1', label: 'seg.', accessibleLabel: 'segunda' },
  { id: '2', label: 'ter.', accessibleLabel: 'terça' },
  { id: '3', label: 'qua.', accessibleLabel: 'quarta' },
  { id: '4', label: 'qui.', accessibleLabel: 'quinta' },
  { id: '5', label: 'sex.', accessibleLabel: 'sexta' },
  { id: '6', label: 'sáb.', accessibleLabel: 'sábado' },
  { id: '0', label: 'dom.', accessibleLabel: 'domingo' },
];

/** "08:00" is "8h", and "08:30" is "8h30". */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)}h${minutes === '00' ? '' : minutes}`;
}

export const formatWindow = (startsAt: string, endsAt: string): string =>
  `${formatTime(startsAt)} às ${formatTime(endsAt)}`;

export const getRowId = (startsAt: string, endsAt: string): string => `${startsAt}-${endsAt}`;

export function getRowTimes({ id }: ScheduleRow): { startsAt: string; endsAt: string } {
  const [startsAt = '', endsAt = ''] = id.split('-');
  return { startsAt, endsAt };
}

/** One row for each pair of start and end, in order of start. */
export function toRows(windows: WeekWindow[]): ScheduleRow[] {
  const ids = [...new Set(windows.map((item) => getRowId(item.startsAt, item.endsAt)))].sort();
  return ids.map((id) => {
    const ofRow = windows.filter((item) => getRowId(item.startsAt, item.endsAt) === id);
    const cells = WEEKDAYS.map((day) => {
      const found = ofRow.find((item) => item.weekday === Number(day.id));
      return [day.id, found ? { capacity: String(found.capacity) } : null];
    });
    const { startsAt, endsAt } = ofRow[0]!;
    return { id, label: formatWindow(startsAt, endsAt), cells: Object.fromEntries(cells) };
  });
}

/** Digits only: `Number` would also read "1e1" as 10. */
export const isCapacity = (text: string): boolean => /^[1-9]\d?$/.test(text);

/** What was typed wrong becomes `NaN`, which goes as `null` for the api to refuse. */
const readCapacity = (text: string): number => (isCapacity(text) ? Number(text) : NaN);

export function toWindows(rows: ScheduleRow[]): WeekWindow[] {
  return rows.flatMap((row) =>
    WEEKDAYS.flatMap(({ id }) => {
      const cell = row.cells[id];
      if (!cell) return [];
      return [{ weekday: Number(id), ...getRowTimes(row), capacity: readCapacity(cell.capacity) }];
    }),
  );
}
