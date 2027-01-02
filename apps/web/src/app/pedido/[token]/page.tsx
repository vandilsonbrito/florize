import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { OrderTracking } from './order-tracking';
import { readTracking } from './read-tracking';
import type { TrackedStatus } from './tracking-texts';

export const metadata: Metadata = {
  title: 'Acompanhar pedido',
  robots: { index: false, follow: false },
};

/** Outside the layout of the store, so that it goes on opening once the store is unpublished. */
export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404. So there is no `loading.tsx`.
  const order = await readTracking(token);
  if (!order) notFound();
  if (order.status === 'pending_payment' || order.status === 'expired') {
    redirect(`/loja/${order.store.slug}/pagamento/${token}`);
  }

  // Nothing cancels a paid order yet: its screen comes with the refund.
  return <OrderTracking order={order} status={order.status as TrackedStatus} />;
}
