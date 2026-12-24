'use client';

import { useState } from 'react';
import { OrderCard } from '../../../components/order-card/order-card';
import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';

const doNothing = () => undefined;

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <OrderCard
      quantity={2}
      title="Buquê de astromélias"
      details="Pedido 1036, 8h às 10h, com cartão"
      status="in_preparation"
      fulfillment="delivery"
      onAdvance={doNothing}
    />
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <LiveCard
        title="Cravos rosa"
        details="Pedido 1037, 10h às 12h, entrega"
        fulfillment="delivery"
      />
      <LiveCard
        title="Zínias do campo"
        details="Pedido 1038, 14h às 16h, retirada na loja"
        fulfillment="pickup"
      />
      <OrderCard
        quantity={3}
        title="Tulipas"
        details="Pedido 1039, 14h às 16h, com cartão"
        status="confirmed"
        fulfillment="delivery"
        saving
        onAdvance={doNothing}
      />
      <OrderCard
        quantity={1}
        title="Astromélias coral"
        details="Pedido 1040, 16h às 18h"
        status="pending_payment"
        fulfillment="delivery"
        onAdvance={doNothing}
      />
    </>
  );
}

interface LiveCardProps {
  title: string;
  details: string;
  fulfillment: FulfillmentType;
}

/** Takes the status that the card asks for, as a screen does after saving it. */
function LiveCard(props: LiveCardProps) {
  const [status, setStatus] = useState<OrderStatus>('confirmed');
  return <OrderCard {...props} quantity={1} status={status} onAdvance={setStatus} />;
}
