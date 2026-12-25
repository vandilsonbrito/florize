import type { ReactNode } from 'react';
import styles from './screen-state.module.css';

export interface ScreenStateProps {
  icon: ReactNode;
  /** What happened. */
  title: string;
  /** 1 when it takes the whole screen, which is the default. */
  headingLevel?: 1 | 2 | 3;
  /** What was kept. */
  children: ReactNode;
  /** The way to start again. */
  action?: ReactNode;
}

export function ScreenState({ icon, title, headingLevel = 1, children, action }: ScreenStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={styles.state}>
      <span className={styles.icon}>{icon}</span>
      <Heading className={styles.title}>{title}</Heading>
      <div className={styles.text}>{children}</div>
      {action}
    </div>
  );
}
