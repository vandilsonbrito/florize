import type { ReactNode } from 'react';
import styles from './card.module.css';

export interface CardProps {
  title: string;
  headingLevel?: 2 | 3;
  children: ReactNode;
  actions?: ReactNode;
}

/** Groups information of the dashboard. Never inside another card: separate with a line instead. */
export function Card({ title, headingLevel = 2, children, actions }: CardProps) {
  const Heading = `h${headingLevel}` as const;

  return (
    <section className={styles.card}>
      <Heading className={styles.title}>{title}</Heading>
      <div className={styles.content}>{children}</div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </section>
  );
}
