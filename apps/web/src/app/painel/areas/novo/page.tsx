import type { Metadata } from 'next';
import { requireStore } from '../../../../lib/access';
import { AreaPage } from '../../area-page';
import { DashboardShell } from '../../dashboard-shell';
import { AreaForm } from '../area-form';

export const metadata: Metadata = {
  title: 'Nova área',
};

export default async function Page() {
  const { store } = await requireStore();
  if (store.role !== 'owner') {
    return <AreaPage title="Nova área" ownerOnly="as áreas de entrega" />;
  }

  return (
    <DashboardShell>
      <AreaForm />
    </DashboardShell>
  );
}
