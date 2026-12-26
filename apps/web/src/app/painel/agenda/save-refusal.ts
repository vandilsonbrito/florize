import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import type { ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { formatWindow } from '../../../lib/date-texts';
import { getRowId, WEEKDAYS, type WeekWindow } from './week-rows';

export interface SaveRefusal {
  title: string;
  /** What to fix, one line for each thing. */
  lines: string[];
  /** The cells to mark. */
  cells: { rowId: string; day: string }[];
}

/** The api points at the times by their position in the list that was sent. */
export function describeRefusal(failure: ApiFailure, sent: WeekWindow[]): SaveRefusal {
  const crossed = findRefused(failure, sent, /^windows\.(\d+)$/);
  if (crossed.length) {
    return { title: 'Há horários que se cruzam', lines: describeCrossed(crossed), cells: [] };
  }

  const full = findRefused(failure, sent, /^windows\.(\d+)\.capacity$/);
  if (full.length) {
    return {
      title: 'Use de 1 a 99 vagas, em número inteiro',
      lines: full.map((item) => `${nameDay(item.weekday)}, ${nameWindow(item)}`),
      cells: full.map((item) => ({
        rowId: getRowId(item.startsAt, item.endsAt),
        day: String(item.weekday),
      })),
    };
  }

  return { title: getFailureMessage(failure, 'salvar a agenda'), lines: [], cells: [] };
}

export function markCells(rows: ScheduleRow[], cells: SaveRefusal['cells']): ScheduleRow[] {
  return rows.map((row) => {
    const marked = cells
      .filter(({ rowId, day }) => rowId === row.id && row.cells[day])
      .map(({ day }) => [day, { ...row.cells[day]!, isInvalid: true }]);
    return { ...row, cells: { ...row.cells, ...Object.fromEntries(marked) } };
  });
}

function findRefused({ fields }: ApiFailure, sent: WeekWindow[], path: RegExp): WeekWindow[] {
  return fields.flatMap((field) => {
    const position = path.exec(field.path)?.[1];
    const found = position === undefined ? undefined : sent[Number(position)];
    return found ? [found] : [];
  });
}

/** As in "Terça: 8h às 12h e 10h às 14h se cruzam." */
function describeCrossed(crossed: WeekWindow[]): string[] {
  const days = [...new Set(crossed.map(({ weekday }) => weekday))];
  return days.map((day) => {
    const times = crossed.filter(({ weekday }) => weekday === day).map(nameWindow);
    return `${nameDay(day)}: ${times.join(' e ')} se cruzam.`;
  });
}

const nameWindow = ({ startsAt, endsAt }: WeekWindow) => formatWindow(startsAt, endsAt);

function nameDay(weekday: number): string {
  const name = WEEKDAYS.find(({ id }) => Number(id) === weekday)!.accessibleLabel;
  return name[0]!.toUpperCase() + name.slice(1);
}
