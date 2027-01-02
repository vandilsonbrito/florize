'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { sendToApi } from '../../../../../../lib/api-client';
import type { OrderStatus } from '../../../../../../lib/order-types';

/** What `GET /order-links/{token}/payment` answers. */
export interface Payment {
  /** Only the screen of the confirmed order shows it. */
  buyerEmail: string;
  /** Names the order, as "1042". */
  code: string;
  status: OrderStatus;
  isSimulated: boolean;
  totalCents: number;
  /** `null` while the order has no page of payment. */
  paymentEndsAt: string | null;
  reservationEndsAt: string;
  serverNow: string;
  store: { id: string; slug: string; name: string; timezone: string };
}

const EVERY_MS = 10_000;

/** The payment as the server last said it, asked again while it waits. */
export function usePayment(token: string, first: Payment) {
  const [payment, setPayment] = useState(first);
  const [hasFailed, setFailed] = useState(false);
  const isOver = payment.status !== 'pending_payment';
  const isPaid = isOver && payment.status !== 'expired';
  const router = useRouter();

  // The server decides what a paid order shows, so the page asks to be built again.
  useEffect(() => {
    if (isPaid) router.refresh();
  }, [isPaid, router]);

  // An answer that was late does not bring the wait back.
  const receive = useCallback((body: unknown) => {
    setPayment((last) => (last.status === 'pending_payment' ? (body as Payment) : last));
  }, []);

  const ask = useCallback(() => {
    // It never rejects: what went wrong comes as its answer.
    void sendToApi('GET', `/api/v1/order-links/${token}/payment`, undefined, receive).then(
      (failure) => setFailed(failure !== null),
    );
  }, [token, receive]);

  useEffect(() => {
    if (isOver) return;
    const interval = setInterval(ask, EVERY_MS);
    return () => clearInterval(interval);
  }, [isOver, ask]);

  return { payment, hasFailed, ask, receive };
}
