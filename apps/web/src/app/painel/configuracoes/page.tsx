import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getSessionHeaders, requireStore } from '../../../lib/access';
import { apiFetch } from '../../../lib/api-fetch';
import { AreaPage } from '../area-page';
import { DashboardShell } from '../dashboard-shell';
import { SettingsForm } from './settings-form';
import { SettingsSkeleton } from './settings-skeleton';
import type { StoreSettings } from './store-settings';

export const metadata: Metadata = {
  title: 'Configurações',
};

export default async function Page() {
  const { store } = await requireStore();
  // Before any question about the settings, which only the owner may ask.
  if (store.role !== 'owner') {
    return <AreaPage title="Configurações" ownerOnly="as configurações" />;
  }

  return (
    <DashboardShell>
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </DashboardShell>
  );
}

async function Settings() {
  const response = await apiFetch('/api/v1/store/settings', { headers: await getSessionHeaders() });
  if (!response.ok) throw new Error(`GET /store/settings answered ${response.status}`);
  return <SettingsForm settings={(await response.json()) as StoreSettings} />;
}
