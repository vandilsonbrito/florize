import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaymentView } from './payment-view';
import { readPayment } from './read-payment';

export const metadata: Metadata = { title: 'Pagamento' };

/**
 * Outside the layout of the store, which answers 404 once it is unpublished: an order that was made
 * goes on. Only the token finds it, so that the link lives through a change of the address.
 */
export default async function PaymentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404.
  const payment = await readPayment(token);
  if (!payment) notFound();

  return <PaymentView token={token} first={payment} />;
}
