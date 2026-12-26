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

interface PageProps {
  /** `data` is the date of a link, as in "?data=2027-01-02". */
  searchParams: Promise<{ data?: string | string[] }>;
}

export default async function Page({ searchParams }: PageProps) {
  await requireStore();
  const { data } = await searchParams;

  return (
    <DashboardShell>
      <Suspense fallback={<ScheduleSkeleton />}>
        <Schedule linkedDate={data} />
      </Suspense>
    </DashboardShell>
  );
}

async function Schedule({ linkedDate }: { linkedDate?: string | string[] }) {
  const response = await apiFetch('/api/v1/store/schedule', { headers: await getSessionHeaders() });
  if (!response.ok) throw new Error(`GET /store/schedule answered ${response.status}`);
  const week = (await response.json()) as Week;
  return <ScheduleScreen week={week} linkedDate={linkedDate} />;
}
