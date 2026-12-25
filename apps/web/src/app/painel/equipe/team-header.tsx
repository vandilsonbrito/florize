import type { ReactNode } from 'react';
import styles from './team.module.css';

/** The title can take the focus, when the control that had it leaves the page. */
export const TEAM_TITLE_ID = 'team-title';

export function TeamHeader({ subtitle, children }: { subtitle?: string; children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div>
        <h1 id={TEAM_TITLE_ID} tabIndex={-1}>
          Equipe
        </h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
