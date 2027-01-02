'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Alert } from '../../components/alert/alert';
import { DashboardMenu } from '../../components/dashboard-menu/dashboard-menu';
import type { Role } from '../../lib/access';
import { useSignOut } from '../../lib/use-sign-out';
import styles from './dashboard-frame.module.css';
import { getMenuItems } from './menu-items';

const ROLE_LABELS: Record<Role, string> = {
  owner: 'dona ou dono',
  staff: 'funcionária ou funcionário',
};

interface DashboardFrameProps {
  storeName: string;
  /** The public page of the store, when there is one to open. */
  storeHref?: string;
  personName: string;
  role: Role;
  children: ReactNode;
}

export function DashboardFrame({
  storeName,
  storeHref,
  personName,
  role,
  children,
}: DashboardFrameProps) {
  const currentPath = usePathname();
  const { signOut, isSigningOut, error } = useSignOut();
  const items = getMenuItems(role).map(({ href, label, Icon }) => ({
    href,
    label,
    icon: <Icon />,
    // A page inside an area, as the form of a product, is still in it.
    isCurrent: currentPath === href || currentPath.startsWith(`${href}/`),
  }));

  return (
    <div className={styles.screen}>
      <DashboardMenu
        storeName={storeName}
        storeHref={storeHref}
        personName={personName}
        roleLabel={ROLE_LABELS[role]}
        items={items}
        onSignOut={signOut}
        isSigningOut={isSigningOut}
      />
      <main className={styles.content}>
        {error && <Alert tone="error" title={error} />}
        {children}
      </main>
    </div>
  );
}
