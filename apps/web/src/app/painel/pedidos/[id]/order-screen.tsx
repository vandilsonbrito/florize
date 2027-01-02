'use client';

import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../../components/button/button';
import { StatusBadge } from '../../../../components/status-badge/status-badge';
import { Toast } from '../../../../components/toast/toast';
import { sendToApi } from '../../../../lib/api-client';
import { formatClock, formatLongDate, formatWindow } from '../../../../lib/date-texts';
import { AdvanceButton } from '../advance-button';
import { getAdvanceStep, type OtherChange } from '../advance-texts';
import { getOrderPath, type Order } from '../order';
import { RefusalNotice } from '../refusal-notice';
import { useAdvanceOrder } from '../use-advance-order';
import { OrderHistory } from './order-history';
import { OrderItems } from './order-items';
import { OrderPeople } from './order-people';
import { OrderProgress } from './order-progress';
import styles from './order.module.css';

interface OrderScreenProps {
  order: Order;
  timezone: string;
}

export function OrderScreen({ order: loaded, timezone }: OrderScreenProps) {
  const [order, setOrder] = useState(loaded);
  const { advance, isSending, refusal, toast, dismissToast } = useAdvanceOrder();
  const step = getAdvanceStep(order.status, order.fulfillment, 'order');
  const otherChange = refusal?.change ?? null;

  /** After someone else moved the order, it is read again, with its history. */
  async function show(latest: Order | OtherChange) {
    if ('history' in latest) return setOrder(latest);
    let read = { ...order, status: latest.status, version: latest.version };
    await sendToApi('GET', getOrderPath(order.id), undefined, (body) => {
      read = body as Order;
    });
    setOrder(read);
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Pedido {order.code}</h1>
          <p className={styles.when}>
            {formatLongDate(order.date)}, {formatWindow(order.startsAt, order.endsAt)}
          </p>
        </div>
        <Button
          variant="secondary"
          icon={<ArrowLeft />}
          href={`/painel/pedidos?data=${order.date}`}
        >
          Voltar aos pedidos
        </Button>
      </header>
      <RefusalNotice refusal={refusal} timezone={timezone} />
      <div className={styles.bar}>
        <StatusBadge status={order.status} />
        {otherChange?.actorName && (
          <span>
            por {otherChange.actorName}, {formatClock(otherChange.changedAt, timezone)}
          </span>
        )}
        {step && (
          <div className={styles.action}>
            <AdvanceButton
              step={step}
              variant="primary"
              withArrow={order.status === 'confirmed'}
              saving={isSending(order.id)}
              onClick={() => void advance(order, step.next, show)}
            />
          </div>
        )}
      </div>
      {otherChange && <OrderProgress order={order} timezone={timezone} />}
      <div className={styles.columns}>
        <div className={styles.column}>
          <OrderItems order={order} />
          <OrderPeople order={order} />
        </div>
        <OrderHistory order={order} timezone={timezone} />
      </div>
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
