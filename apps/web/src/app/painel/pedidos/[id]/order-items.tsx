import { Card } from '../../../../components/card/card';
import { Photo } from '../../../../components/photo/photo';
import { formatPrice } from '../../../../lib/format-price';
import type { OrderStatus } from '../../../../lib/order-types';
import type { Order, OrderItem } from '../order';
import styles from './order.module.css';

const UNPAID: OrderStatus[] = ['pending_payment', 'expired', 'cancelled'];

export function OrderItems({ order }: { order: Order }) {
  return (
    <Card title="O que preparar">
      <ul className={styles.items}>
        {order.items.map((item) => (
          <Item key={item.id} item={item} />
        ))}
      </ul>
      <Totals order={order} />
    </Card>
  );
}

function Item({ item }: { item: OrderItem }) {
  return (
    <li className={styles.item}>
      {item.photoUrl ? (
        <Photo src={item.photoUrl} name="" className={styles.photo!} />
      ) : (
        <span className={styles.photo} aria-hidden />
      )}
      <div className={styles.itemText}>
        <div className={styles.row}>
          <strong>
            {item.quantity} × {item.productName}
          </strong>
          <strong>{formatPrice(item.unitPriceCents * item.quantity)}</strong>
        </div>
        {item.message ? (
          <div className={styles.message}>
            <strong>Mensagem do cartão</strong>
            <p>{item.message}</p>
          </div>
        ) : (
          <p className={styles.soft}>Sem mensagem</p>
        )}
      </div>
    </li>
  );
}

function Totals({ order }: { order: Order }) {
  const { fulfillment, address, deliveryFeeCents, totalCents, status } = order;
  return (
    <div className={styles.totals}>
      {fulfillment === 'delivery' && (
        <div className={styles.row}>
          <span>Entrega, {address?.neighborhood}</span>
          <span>{formatPrice(deliveryFeeCents)}</span>
        </div>
      )}
      <div className={styles.row}>
        <strong>{UNPAID.includes(status) ? 'Total' : 'Total pago com Pix'}</strong>
        <strong>{formatPrice(totalCents)}</strong>
      </div>
    </div>
  );
}
