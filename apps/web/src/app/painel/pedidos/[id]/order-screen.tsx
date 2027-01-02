import { ArrowLeft } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import { StatusBadge } from '../../../../components/status-badge/status-badge';
import { formatLongDate, formatWindow } from '../../../../lib/date-texts';
import type { Order } from '../order';
import { OrderHistory } from './order-history';
import { OrderItems } from './order-items';
import { OrderPeople } from './order-people';
import styles from './order.module.css';

export function OrderScreen({ order, timezone }: { order: Order; timezone: string }) {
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
      <div className={styles.bar}>
        <StatusBadge status={order.status} />
      </div>
      <div className={styles.columns}>
        <div className={styles.column}>
          <OrderItems order={order} />
          <OrderPeople order={order} />
        </div>
        <OrderHistory order={order} timezone={timezone} />
      </div>
    </div>
  );
}
