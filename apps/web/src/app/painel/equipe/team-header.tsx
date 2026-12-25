import type { ReactNode } from 'react';
import styles from './team.module.css';

const TITLE_ID = 'team-title';

/** For when the control that had the focus leaves the page. */
export function focusTeamTitle(): void {
  document.getElementById(TITLE_ID)?.focus();
}

export function TeamHeader({ subtitle, children }: { subtitle?: string; children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div>
        <h1 id={TITLE_ID} tabIndex={-1}>
          Equipe
        </h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
