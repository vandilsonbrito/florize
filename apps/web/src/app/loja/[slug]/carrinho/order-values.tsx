import { countArrangements, describeArrangements, subtotalCents } from '../../../../lib/cart/cart';
import type { CartItem } from '../../../../lib/cart/cart';
import { formatPrice } from '../../../../lib/format-price';
import type { TimeChoice } from '../../../../lib/time-choice';
import styles from '../../../(pagamento)/loja/[slug]/pagamento/[token]/order-amounts.module.css';

/** The values that the customer sees before paying. */
export function OrderValues({
  items,
  method,
  feeCents,
}: {
  items: CartItem[];
  method: TimeChoice['method'];
  /** `null` with a pickup, and with a delivery to a CEP that is not served yet. */
  feeCents: number | null;
}) {
  const subtotal = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );
  const fee = method === 'delivery' ? feeCents : null;

  return (
    <dl className={styles.values}>
      <div>
        <dt>{describeArrangements(countArrangements(items))}</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      {fee !== null && (
        <div>
          <dt>Entrega</dt>
          <dd>{formatPrice(fee)}</dd>
        </div>
      )}
      {method === 'pickup' && (
        <div>
          <dt>Retirada na loja</dt>
          <dd>Sem taxa</dd>
        </div>
      )}
      <div className={styles.total}>
        <dt>Total</dt>
        <dd>{formatPrice(subtotal + (fee ?? 0))}</dd>
      </div>
    </dl>
  );
}
