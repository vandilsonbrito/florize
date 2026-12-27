'use client';

import { useCallback, useEffect, useState } from 'react';
import { sendToApi } from '../../../../../../lib/api-client';

/** What `GET /order-links/{token}/payment` answers. */
export interface Payment {
  status: 'pending_payment' | 'expired';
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
  const isOver = payment.status === 'expired';

  const ask = useCallback(() => {
    // It never rejects: what went wrong comes as its answer.
    void sendToApi(
      'GET',
      `/api/v1/order-links/${token}/payment`,
      undefined,
      // An answer that was late does not bring the wait back.
      (body) => setPayment((last) => (last.status === 'expired' ? last : (body as Payment))),
    ).then((failure) => setFailed(failure !== null));
  }, [token]);

  useEffect(() => {
    if (isOver) return;
    const interval = setInterval(ask, EVERY_MS);
    return () => clearInterval(interval);
  }, [isOver, ask]);

  return { payment, hasFailed, ask };
}
