import { Card } from '../../../../components/card/card';
import { formatMoment } from '../../../../lib/date-texts';
import type { OrderStatus } from '../../../../lib/order-types';
import type { Order, OrderChange } from '../order';
import styles from './order.module.css';

const TITLES: Record<Exclude<OrderStatus, 'pending_payment'>, string> = {
  confirmed: 'Pagamento confirmado',
  in_preparation: 'Preparo iniciado',
  ready: 'Pedido pronto',
  out_for_delivery: 'Saiu para entrega',
  completed: 'Pedido concluído',
  expired: 'Reserva expirada',
  cancelled: 'Pedido cancelado',
};

interface Entry {
  title: string;
  detail: string;
}

export function OrderHistory({ order, timezone }: { order: Order; timezone: string }) {
  const entries = order.history.flatMap((change) => describeChange(change, order, timezone));

  return (
    <Card title="Histórico">
      <ol className={styles.history}>
        {entries.map(({ title, detail }, index) => (
          // The list never changes by itself.
          <li key={index}>
            <strong>{title}</strong>
            <span className={styles.line}>{detail}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function describeChange(change: OrderChange, order: Order, timezone: string): Entry[] {
  const { status, at, actorName } = change;
  const moment = formatMoment(at, timezone);
  // The order is born waiting for payment, with its time reserved.
  if (status === 'pending_payment') {
    const minutes = Math.round((Date.parse(order.reservationEndsAt) - Date.parse(at)) / 60_000);
    return [
      { title: `Horário reservado por ${minutes} minutos`, detail: moment },
      { title: 'Pedido criado', detail: `${moment}, pela loja online` },
    ];
  }

  const detail = actorName ? `${moment}, por ${actorName}` : moment;
  return [{ title: TITLES[status], detail }];
}
