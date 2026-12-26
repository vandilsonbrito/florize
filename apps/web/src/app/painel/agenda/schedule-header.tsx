import type { ReactNode } from 'react';
import styles from './schedule.module.css';

export function ScheduleHeader({ children }: { children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div>
        <h1>Agenda</h1>
        <p className={styles.subtitle}>Quantos arranjos a equipe prepara em cada horário</p>
      </div>
      {children}
    </header>
  );
}
