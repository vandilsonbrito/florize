import type { Metadata } from 'next';
import { requireStore } from '../../../lib/access';
import { todayIn } from '../../../lib/date-texts';
import { isDate } from '../agenda/format-date';
import { DashboardShell } from '../dashboard-shell';
import { OrdersScreen } from './orders-screen';

export const metadata: Metadata = {
  title: 'Pedidos',
};

interface PageProps {
  /** `data` is the date shown, as in "?data=2027-05-07". Without it, today. */
  searchParams: Promise<{ data?: string | string[] }>;
}

export default async function Page({ searchParams }: PageProps) {
  const { store } = await requireStore();
  const { data } = await searchParams;
  const date = typeof data === 'string' && isDate(data) ? data : todayIn(store.timezone);

  return (
    <DashboardShell>
      {/* Another date starts from nothing, so it never shows the orders of the one before. */}
      <OrdersScreen key={date} date={date} timezone={store.timezone} />
    </DashboardShell>
  );
}
