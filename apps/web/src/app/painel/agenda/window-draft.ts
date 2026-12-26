import type { ScheduleRow } from '../../../components/schedule-editor/find-capacity-conflicts';
import { formatWindow } from '../../../lib/date-texts';
import { getRowId, isCapacity, WEEKDAYS } from './week-rows';

/** What is typed about a time, before it goes into the grid. */
export interface WindowDraft {
  startsAt: string;
  endsAt: string;
  /** Ids of the columns of the grid. */
  days: string[];
  /** Empty, in an edit, keeps the number of each day. */
  capacity: string;
}

export type DraftErrors = Partial<Record<keyof WindowDraft, string>>;

export const EMPTY_DRAFT: WindowDraft = { startsAt: '', endsAt: '', days: [], capacity: '' };

export const getDays = (row: ScheduleRow): string[] =>
  WEEKDAYS.map(({ id }) => id).filter((id) => row.cells[id]);

const getCapacities = (row: ScheduleRow): string[] =>
  getDays(row).map((day) => row.cells[day]!.capacity);

export function draftOf(row: ScheduleRow): WindowDraft {
  const [startsAt = '', endsAt = ''] = row.id.split('-');
  const capacities = [...new Set(getCapacities(row))];
  const capacity = capacities.length === 1 ? capacities[0]! : '';
  return { startsAt, endsAt, days: getDays(row), capacity };
}

/** `edited` is the row that the draft started from. */
export function checkDraft(draft: WindowDraft, edited?: ScheduleRow): DraftErrors {
  const errors: DraftErrors = {
    startsAt: draft.startsAt ? undefined : 'Informe o início.',
    endsAt: checkEnd(draft),
    days: draft.days.length ? undefined : 'Escolha ao menos um dia.',
    capacity: isCapacityMissing(draft, edited) ? 'Use um número inteiro de 1 a 99.' : undefined,
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

function checkEnd({ startsAt, endsAt }: WindowDraft): string | undefined {
  if (!endsAt) return 'Informe o fim.';
  if (endsAt === '00:00') return 'O fim não pode ser 00:00. Use até 23:59.';
  return endsAt <= startsAt ? 'O fim precisa ser depois do início.' : undefined;
}

function isCapacityMissing({ capacity, days }: WindowDraft, edited?: ScheduleRow): boolean {
  if (capacity === '') return !edited || days.some((day) => !edited.cells[day]);
  return !isCapacity(capacity);
}

/** Puts the time of the draft in the grid, in the place of the edited one when there is one. */
export function applyDraft(
  rows: ScheduleRow[],
  draft: WindowDraft,
  edited?: ScheduleRow,
): ScheduleRow[] {
  const id = getRowId(draft.startsAt, draft.endsAt);
  const others = rows.filter((row) => row !== edited && row.id !== edited?.id);
  const same = others.find((row) => row.id === id);
  const cells = WEEKDAYS.map((day) => {
    if (!draft.days.includes(day.id)) return [day.id, same?.cells[day.id] ?? null];
    const capacity = draft.capacity || edited!.cells[day.id]!.capacity;
    return [day.id, { capacity }];
  });
  const label = formatWindow(draft.startsAt, draft.endsAt);
  const row = { id, label, cells: Object.fromEntries(cells) };
  return [...others.filter((other) => other !== same), row].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}

/** A row without any day leaves the grid. */
export function removeDays(rows: ScheduleRow[], rowId: string, days: string[]): ScheduleRow[] {
  return rows.flatMap((row) => {
    if (row.id !== rowId) return [row];
    const removed = Object.fromEntries(days.map((day) => [day, null]));
    const changed = { ...row, cells: { ...row.cells, ...removed } };
    return getDays(changed).length ? [changed] : [];
  });
}
