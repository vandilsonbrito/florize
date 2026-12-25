import type { ReactNode } from 'react';
import styles from './scroll-region.module.css';

export interface ScrollRegionProps {
  /** What is inside, for screen readers. */
  label: string;
  children: ReactNode;
}

/** Scrolls what is wider than the space, without pushing the page. */
export function ScrollRegion({ label, children }: ScrollRegionProps) {
  return (
    // It takes the focus so that the arrow keys can scroll it.
    <div role="region" aria-label={label} tabIndex={0} className={styles.region}>
      {children}
    </div>
  );
}
