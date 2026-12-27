import { countArrangements, subtotalCents, type CartItem } from '../../../../lib/cart/cart';
import { formatPrice } from '../../../../lib/format-price';
import type { TimeChoice } from '../../../../lib/time-choice';
import styles from './customer.module.css';

/** The values that the customer sees before paying. */
export function OrderValues({
  items,
  method,
  feeCents,
}: {
  items: CartItem[];
  method: TimeChoice['method'];
  feeCents: number | null;
}) {
  const count = countArrangements(items);
  const subtotal = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );
  const fee = method === 'delivery' ? (feeCents ?? 0) : null;

  return (
    <dl className={styles.values}>
      <div>
        <dt>
          {count} {count === 1 ? 'arranjo' : 'arranjos'}
        </dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      {fee !== null && (
        <div>
          <dt>Entrega</dt>
          <dd>{formatPrice(fee)}</dd>
        </div>
      )}
      <div className={styles.total}>
        <dt>Total</dt>
        <dd>{formatPrice(subtotal + (fee ?? 0))}</dd>
      </div>
    </dl>
  );
}
