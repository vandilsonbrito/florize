'use client';

import { useRef, useState } from 'react';
import { sendToApi } from '../../../lib/api-client';
import type { OrderStatus } from '../../../lib/order-types';
import type { OtherChange } from './advance-texts';
import { getOrderPath, type Order } from './order';

const DONE: Partial<Record<OrderStatus, string>> = {
  in_preparation: 'em preparo',
  ready: 'pronto',
  out_for_delivery: 'saiu para entrega',
  completed: 'concluído',
};

/** Why the last change was not applied. Without `change`, it did not get through. */
export interface Refusal {
  code: string;
  change: OtherChange | null;
}

interface Target {
  id: string;
  code: string;
  version: number;
}

/** Sends the changes of status, and says how each one ended. */
export function useAdvanceOrder() {
  // A ref, and not only the state: a second touch may come before the screen changes.
  const inFlight = useRef(new Set<string>());
  const [sending, setSending] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [toast, setToast] = useState<{ id: string; message: string } | null>(null);

  /** `show` puts on the screen where the order stands, after this change or the one before it. */
  async function advance(
    { id, code, version }: Target,
    status: OrderStatus,
    show: (latest: Order | OtherChange) => void | Promise<void>,
  ): Promise<void> {
    if (inFlight.current.has(id)) return;
    inFlight.current.add(id);
    setSending([...inFlight.current]);
    setRefusal(null);

    let answer: Order | undefined;
    const path = `${getOrderPath(id)}/status`;
    const failure = await sendToApi('POST', path, { version, status }, (body) => {
      answer = body as Order;
    });
    const change =
      failure?.code === 'ORDER_CHANGED' ? (failure.details as unknown as OtherChange) : null;
    const latest = answer ?? change;
    if (latest) await show(latest);
    if (answer) {
      setToast({ id: `${id}-${answer.version}`, message: `Pedido ${code} ${DONE[status]}.` });
    }
    if (failure) setRefusal({ code, change });

    inFlight.current.delete(id);
    setSending([...inFlight.current]);
  }

  return {
    advance,
    isSending: (id: string) => sending.includes(id),
    refusal,
    toast,
    dismissToast: () => setToast(null),
  };
}
