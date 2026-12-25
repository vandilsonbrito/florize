'use client';

import { CheckCheck, PackageCheck, Scissors, Truck } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { FulfillmentType, OrderStatus } from '../../lib/order-types';
import { Button } from '../button/button';
import { StatusBadge } from '../status-badge/status-badge';
import { getNextOrderStep } from './get-next-order-step';
import styles from './order-card.module.css';

/** The icon of each action, which is the one of the status it leads to. */
const ICONS: Partial<Record<OrderStatus, ReactNode>> = {
  in_preparation: <Scissors />,
  ready: <PackageCheck />,
  out_for_delivery: <Truck />,
  completed: <CheckCheck />,
};

export interface OrderCardProps {
  quantity: number;
  title: string;
  /** As in "Pedido 1036, 8h às 10h, com cartão". */
  details: string;
  status: OrderStatus;
  fulfillment: FulfillmentType;
  saving?: boolean;
  onAdvance(next: OrderStatus): void;
}

export function OrderCard({
  quantity,
  title,
  details,
  status,
  fulfillment,
  saving,
  onAdvance,
}: OrderCardProps) {
  const detailsId = useId();
  const step = getNextOrderStep(status, fulfillment);

  return (
    <article className={styles.card}>
      <span className={styles.quantity}>{quantity}</span>
      <div className={styles.info}>
        <strong className={styles.title}>{title}</strong>
        <span id={detailsId} className={styles.details}>
          {details}
        </span>
        <StatusBadge status={status} />
      </div>
      {step && (
        <Button
          icon={ICONS[step.next]}
          saving={saving}
          // Every card of the day has the same buttons. This says which order it is.
          aria-describedby={detailsId}
          onClick={() => onAdvance(step.next)}
        >
          {step.label}
        </Button>
      )}
    </article>
  );
}
