import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { readTracking } from '../../../../../pedido/[token]/read-tracking';
import { LeaveForTracking } from './leave-for-tracking';
import { PaymentConfirmed } from './payment-confirmed';
import { PaymentView } from './payment-view';
import { readPayment } from './read-payment';
import type { Payment } from './use-payment';

export const metadata: Metadata = { title: 'Pagamento' };

const PAST_CONFIRMATION = new Set<Payment['status']>([
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
]);

/**
 * Outside the layout of the store, which answers 404 once it is unpublished: an order that was made
 * goes on. Only the token finds it, so that the link lives through a change of the address.
 */
export default async function PaymentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404.
  const payment = await readPayment(token);
  if (!payment) notFound();

  const { status, store, code } = payment;
  if (PAST_CONFIRMATION.has(status)) {
    return <LeaveForTracking token={token} storeId={store.id} code={code} />;
  }
  if (status !== 'confirmed') return <PaymentView token={token} first={payment} />;

  const order = await readTracking(token);
  if (!order) notFound();
  return <PaymentConfirmed token={token} payment={payment} order={order} />;
}
