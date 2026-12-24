import type { ReactNode } from 'react';
import { ScrollRegion } from './scroll-region';
import styles from './table.module.css';

export interface TableProps<Row> {
  /** What the table is about, for screen readers. */
  label: string;
  /** The first one names the row. Values go at the end, as in "Taxa". */
  columns: {
    id: string;
    header: string;
    align?: 'start' | 'end';
    width?: string;
    render(row: Row): ReactNode;
  }[];
  rows: Row[];
  getRowKey(row: Row): string;
  /** In pixels. The table scrolls when there is less space than this. */
  minWidth?: number;
}

// Without 'use client': a page of the server could not give `render`, a function, to the browser.
export function Table<Row>({ label, columns, rows, getRowKey, minWidth }: TableProps<Row>) {
  return (
    <ScrollRegion label={label}>
      <table className={styles.table} style={{ minWidth }}>
        <thead>
          <tr>
            {columns.map(({ id, header, align, width }) => (
              <th key={id} scope="col" data-align={align} style={{ width }}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map(({ id, align, render }, index) =>
                index === 0 ? (
                  <th key={id} scope="row" data-align={align}>
                    {render(row)}
                  </th>
                ) : (
                  <td key={id} data-align={align}>
                    {render(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
