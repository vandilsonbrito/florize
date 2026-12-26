'use client';

import { useId, useState, type ReactNode } from 'react';
import { ScrollRegion } from '../table/scroll-region';
import {
  findCapacityConflicts,
  type CapacityConflict,
  type ScheduleCell,
  type ScheduleRow,
} from './find-capacity-conflicts';
import styles from './schedule-editor.module.css';

export interface ScheduleEditorProps {
  /** What the schedule is about, for screen readers. */
  label: string;
  /** As in "sex." and "sexta". */
  columns: { id: string; label: string; accessibleLabel: string }[];
  rows: ScheduleRow[];
  readOnly?: boolean;
  onCapacityChange?(rowId: string, columnId: string, capacity: string): void;
  /** Every time someone leaves a cell, with an empty list when there is no conflict. */
  onConflictsChange?(conflicts: CapacityConflict[]): void;
  /** Buttons about a whole row, as to edit or remove its time. */
  rowActions?(row: ScheduleRow): ReactNode;
}

export function ScheduleEditor({
  label,
  columns,
  rows,
  readOnly = false,
  onCapacityChange,
  onConflictsChange,
  rowActions,
}: ScheduleEditorProps) {
  const conflicts = findCapacityConflicts(rows);

  return (
    <ScrollRegion label={label}>
      <table className={styles.schedule}>
        <thead>
          <tr>
            <th scope="col">Horário</th>
            {columns.map((column) => (
              <th key={column.id} scope="col">
                {column.label}
              </th>
            ))}
            {rowActions && (
              <th scope="col">
                <span className="visually-hidden">Ações</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              {columns.map((column) => (
                <td key={column.id}>
                  <Cell
                    label={`Vagas, ${column.accessibleLabel}, ${row.label}`}
                    cell={row.cells[column.id] ?? null}
                    hasConflict={conflicts.some(
                      ({ rowId, columnId }) => rowId === row.id && columnId === column.id,
                    )}
                    readOnly={readOnly}
                    onChange={(capacity) => onCapacityChange?.(row.id, column.id, capacity)}
                    onLeave={() => onConflictsChange?.(conflicts)}
                  />
                </td>
              ))}
              {rowActions && <td className={styles.actions}>{rowActions(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

interface CellProps {
  label: string;
  cell: ScheduleCell | null;
  hasConflict: boolean;
  readOnly: boolean;
  onChange(capacity: string): void;
  onLeave(): void;
}

function Cell({ cell, readOnly, ...fieldProps }: CellProps) {
  const reservedId = useId();
  if (!cell) return <span className={styles.closed}>Fechado</span>;

  return (
    <>
      {readOnly ? (
        <span className={styles.capacity}>{cell.capacity}</span>
      ) : (
        <CapacityField {...fieldProps} cell={cell} reservedId={reservedId} />
      )}
      {cell.reserved !== undefined && (
        <small id={reservedId} className={styles.reserved}>{`${cell.reserved} reserv.`}</small>
      )}
    </>
  );
}

interface CapacityFieldProps extends Omit<CellProps, 'cell' | 'readOnly'> {
  cell: ScheduleCell;
  reservedId: string;
}

function CapacityField({
  label,
  cell,
  hasConflict,
  reservedId,
  onChange,
  onLeave,
}: CapacityFieldProps) {
  // While someone types "10", the "1" is not a conflict yet: the mark waits until they leave.
  const [markWhileEditing, setMarkWhileEditing] = useState<boolean | null>(null);
  const isMarked = markWhileEditing ?? hasConflict;

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={styles.field}
      value={cell.capacity}
      aria-label={label}
      aria-describedby={cell.reserved === undefined ? undefined : reservedId}
      aria-invalid={cell.isInvalid || isMarked || undefined}
      onFocus={() => setMarkWhileEditing(hasConflict)}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => {
        setMarkWhileEditing(null);
        onLeave();
      }}
    />
  );
}
