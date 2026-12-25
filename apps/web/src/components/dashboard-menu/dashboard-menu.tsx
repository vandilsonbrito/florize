'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '../button/button';
import { Logo } from '../logo/logo';
import styles from './dashboard-menu.module.css';

export interface DashboardMenuProps {
  storeName: string;
  personName: string;
  /** As in "dona ou dono". */
  roleLabel?: string;
  /** Only the pages that this person can open. */
  items: { href: string; label: string; icon: ReactNode; isCurrent: boolean }[];
  onSignOut(): void;
  /** The button then shows "Saindo" and ignores clicks. */
  isSigningOut?: boolean;
}

/**
 * Goes beside the content, in a parent with `display: flex` and `flex-wrap: wrap`. It moves to the
 * top when the content does not fit beside it.
 */
export function DashboardMenu({
  storeName,
  personName,
  roleLabel,
  items,
  onSignOut,
  isSigningOut = false,
}: DashboardMenuProps) {
  return (
    <aside className={styles.menu}>
      <div className={styles.logo}>
        <Logo variant="principal" height={34} />
      </div>
      <nav className={styles.items} aria-label="Painel">
        {items.map(({ href, label, icon, isCurrent }) => (
          <Link
            key={href}
            href={href}
            className={styles.item}
            aria-current={isCurrent ? 'page' : undefined}
          >
            {icon}
            <span className={styles.label}>{label}</span>
          </Link>
        ))}
      </nav>
      <div className={styles.account}>
        <div className={styles.names}>
          <strong>{storeName}</strong>
          <span className={styles.person}>
            {roleLabel ? `${personName}, ${roleLabel}` : personName}
          </span>
        </div>
        <Button variant="secondary" onClick={onSignOut} saving={isSigningOut} savingText="Saindo">
          Sair
        </Button>
      </div>
    </aside>
  );
}
