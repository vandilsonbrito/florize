import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getSessionHeaders, requireStore } from '../../../lib/access';
import { apiFetch } from '../../../lib/api-fetch';
import { DashboardShell } from '../dashboard-shell';
import { ScheduleScreen } from './schedule-screen';
import { ScheduleSkeleton } from './schedule-skeleton';
import type { Week } from './schedule';

export const metadata: Metadata = {
  title: 'Agenda',
};

export default async function Page() {
  await requireStore();

  return (
    <DashboardShell>
      <Suspense fallback={<ScheduleSkeleton />}>
        <Schedule />
      </Suspense>
    </DashboardShell>
  );
}

async function Schedule() {
  const response = await apiFetch('/api/v1/store/schedule', { headers: await getSessionHeaders() });
  if (!response.ok) throw new Error(`GET /store/schedule answered ${response.status}`);
  return <ScheduleScreen week={(await response.json()) as Week} />;
}
