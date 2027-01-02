import type { Tracking } from '../../../../../pedido/[token]/read-tracking';
import { countArrangements, describeArrangements } from '../../../../../../lib/cart/cart';
import { formatPrice } from '../../../../../../lib/format-price';
import styles from './order-amounts.module.css';

/** What the order costs, with the values kept when it was made. */
export function OrderAmounts({ order, totalLabel }: { order: Tracking; totalLabel: string }) {
  return (
    <dl className={styles.values}>
      <div>
        <dt>{describeArrangements(countArrangements(order.items))}</dt>
        <dd>{formatPrice(order.itemsTotalCents)}</dd>
      </div>
      {order.fulfillment === 'delivery' && (
        <div>
          <dt>Entrega</dt>
          <dd>{formatPrice(order.deliveryFeeCents)}</dd>
        </div>
      )}
      <div className={styles.total}>
        <dt>{totalLabel}</dt>
        <dd>{formatPrice(order.totalCents)}</dd>
      </div>
    </dl>
  );
}
