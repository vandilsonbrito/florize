import type { ReactNode } from 'react';
import { Logo } from '../components/logo/logo';
import styles from './access-page.module.css';

/** A narrow page with the logo, for who is not in the dashboard. */
export function AccessPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.logo}>
        <Logo variant="principal" height={40} />
      </div>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </main>
  );
}
