export interface ScheduleCell {
  /** Text, because the field can be empty. */
  capacity: string;
  reserved?: number;
  /** The screen refuses the number, as in one above 99. */
  isInvalid?: boolean;
}

export interface ScheduleRow {
  id: string;
  /** As in "10h às 12h". */
  label: string;
  /** By the id of the column. `null` is a closed time. */
  cells: Record<string, ScheduleCell | null>;
}

export interface CapacityConflict {
  rowId: string;
  columnId: string;
  capacity: number;
  reserved: number;
}

/** The cells with fewer vacancies than what is already reserved. */
export function findCapacityConflicts(rows: ScheduleRow[]): CapacityConflict[] {
  return rows.flatMap(({ id: rowId, cells }) =>
    Object.entries(cells).flatMap(([columnId, cell]) => {
      if (!cell || cell.capacity === '' || cell.reserved === undefined) return [];
      const capacity = Number(cell.capacity);
      return capacity < cell.reserved
        ? [{ rowId, columnId, capacity, reserved: cell.reserved }]
        : [];
    }),
  );
}
