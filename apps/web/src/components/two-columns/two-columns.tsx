import type { ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './two-columns.module.css';

interface Props {
  content: ReactNode;
  summary: ReactNode;
  /**
   * Puts the summary on the light colour of the store, up to the right edge of the window. The
   * columns then give their own spacing, and the parent must be a flex column.
   */
  tinted?: boolean;
}

/**
 * Two columns from 900 px on, and one below that. The content comes first in the HTML, so the focus
 * and a screen reader pass through it before the summary.
 */
export function TwoColumns({ content, summary, tinted = false }: Props) {
  const columns = (
    <div className={joinClasses(styles.columns, tinted && styles.split)}>
      <div className={styles.column}>{content}</div>
      <div className={styles.column}>{summary}</div>
    </div>
  );

  return tinted ? <div className={styles.band}>{columns}</div> : columns;
}
