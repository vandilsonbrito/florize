import { requireStore } from '../../lib/access';
import { DashboardShell } from './dashboard-shell';
import { OwnerOnlyState } from './owner-only-state';

interface AreaPageProps {
  title: string;
  /** The area with its article, as in "a equipe". Give it when only the owner may open the page. */
  ownerOnly?: string;
}

/** An area of the dashboard. The content of each one comes with its own feature. */
export async function AreaPage({ title, ownerOnly }: AreaPageProps) {
  const { store } = await requireStore();
  const isClosed = ownerOnly !== undefined && store.role !== 'owner';

  return (
    <DashboardShell>
      {isClosed ? (
        <OwnerOnlyState area={ownerOnly} ownerName={store.ownerName} />
      ) : (
        <h1>{title}</h1>
      )}
    </DashboardShell>
  );
}
