import type { ReactNode } from 'react';
import { requireStore } from '../../lib/access';
import { DashboardFrame } from './dashboard-frame';

/** The menu around the content. Every page of the dashboard uses it, so the menu is never old. */
export async function DashboardShell({ children }: { children: ReactNode }) {
  const { user, store } = await requireStore();
  return (
    <DashboardFrame
      storeName={store.name}
      storeHref={store.isPublished ? `/loja/${store.slug}` : undefined}
      personName={user.name}
      role={store.role}
    >
      {children}
    </DashboardFrame>
  );
}
