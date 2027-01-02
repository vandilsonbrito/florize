import type { ReactNode } from 'react';
import styles from './two-columns.module.css';

/**
 * Two columns from 900 px on, and one below that. The content comes first in the HTML, so the focus
 * and a screen reader pass through it before the summary.
 */
export function TwoColumns({ content, summary }: { content: ReactNode; summary: ReactNode }) {
  return (
    <div className={styles.columns}>
      <div className={styles.column}>{content}</div>
      <div className={styles.column}>{summary}</div>
    </div>
  );
}
