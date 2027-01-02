import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionHeaders, requireStore } from '../../../../lib/access';
import { apiFetch } from '../../../../lib/api-fetch';
import { DashboardShell } from '../../dashboard-shell';
import { getOrderPath, type Order } from '../order';
import { OrderScreen } from './order-screen';

export const metadata: Metadata = {
  title: 'Pedido',
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { store } = await requireStore();
  const order = await readOrder((await params).id);

  return (
    <DashboardShell>
      <OrderScreen key={order.id} order={order} timezone={store.timezone} />
    </DashboardShell>
  );
}

async function readOrder(id: string): Promise<Order> {
  const response = await apiFetch(getOrderPath(id), { headers: await getSessionHeaders() });
  // The same answer for an order of another store and for one that does not exist.
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`GET /store/orders/{id} answered ${response.status}`);
  return (await response.json()) as Order;
}
