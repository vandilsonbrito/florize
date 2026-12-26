import type { Metadata } from 'next';
import { requireStore } from '../../../lib/access';
import { AreaPage } from '../area-page';
import { DashboardShell } from '../dashboard-shell';
import { AreasScreen } from './areas-screen';

export const metadata: Metadata = {
  title: 'Áreas de entrega',
};

export default async function Page() {
  const { store } = await requireStore();
  if (store.role !== 'owner') {
    return <AreaPage title="Áreas de entrega" ownerOnly="as áreas de entrega" />;
  }

  return (
    <DashboardShell>
      <AreasScreen />
    </DashboardShell>
  );
}
