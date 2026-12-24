import type { ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './timeline.module.css';

export interface TimelineStep {
  id: string;
  label: string;
  /** As in "hoje, 9h50". */
  detail?: string | undefined;
  icon: ReactNode;
  state: 'done' | 'current' | 'upcoming';
}

export interface TimelineProps {
  /** For the steps of an order, see `buildOrderTimeline`. */
  steps: TimelineStep[];
}

export function Timeline({ steps }: TimelineProps) {
  return (
    <ol className={styles.timeline}>
      {steps.map(({ id, label, detail, icon, state }) => (
        <li
          key={id}
          className={joinClasses(styles.step, styles[state])}
          aria-current={state === 'current' ? 'step' : undefined}
        >
          <span className={styles.mark}>{icon}</span>
          <div className={styles.text}>
            <strong className={styles.label}>{label}</strong>
            {detail && <span className={styles.detail}>{detail}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}
