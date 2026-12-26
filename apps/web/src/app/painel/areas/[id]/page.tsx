import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionHeaders, requireStore } from '../../../../lib/access';
import { apiFetch } from '../../../../lib/api-fetch';
import { AreaPage } from '../../area-page';
import { DashboardShell } from '../../dashboard-shell';
import { AreaForm } from '../area-form';
import { AREAS_PATH, type Area } from '../areas';

export const metadata: Metadata = {
  title: 'Editar área',
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { store } = await requireStore();
  // Before any question about the area, which only the owner may ask.
  if (store.role !== 'owner') {
    return <AreaPage title="Editar área" ownerOnly="as áreas de entrega" />;
  }

  const area = await readArea((await params).id);
  return (
    <DashboardShell>
      <AreaForm key={area.id} area={area} />
    </DashboardShell>
  );
}

async function readArea(id: string): Promise<Area> {
  const response = await apiFetch(`${AREAS_PATH}/${encodeURIComponent(id)}`, {
    headers: await getSessionHeaders(),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`GET /store/areas/{id} answered ${response.status}`);
  return (await response.json()) as Area;
}
