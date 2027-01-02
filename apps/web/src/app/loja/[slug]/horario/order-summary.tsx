import { Button } from '../../../../components/button/button';
import { subtotalCents, type CartItem } from '../../../../lib/cart/cart';
import { formatPrice } from '../../../../lib/format-price';
import { OrderValues } from '../carrinho/order-values';
import { ChosenWhen, YourOrder } from '../carrinho/your-order';
import type { Method } from './receive-choice';
import styles from './schedule.module.css';

export interface Chosen {
  date: string;
  startsAt: string;
  endsAt: string;
}

export function OrderSummary({
  slug,
  items,
  chosen,
  method,
  feeCents,
  isPickingAgain,
}: {
  slug: string;
  items: CartItem[];
  /** `null` until there is a time. */
  chosen: Chosen | null;
  method: Method;
  /** `null` with a delivery to a CEP that is not served yet, and with a pickup. */
  feeCents: number | null;
  /** Who lost a time already saw the values, and only picks another one. */
  isPickingAgain: boolean;
}) {
  const canGoOn = method === 'pickup' || feeCents !== null;

  return (
    <YourOrder slug={slug} items={items}>
      <div aria-live="polite" className={styles.chosen}>
        {chosen && <ChosenWhen {...chosen} />}
        {chosen && !isPickingAgain && (
          <OrderValues items={items} method={method} feeCents={feeCents} />
        )}
        {!chosen && !isPickingAgain && <Subtotal items={items} />}
      </div>
      {chosen && canGoOn && (
        <Button href={`/loja/${slug}/dados`} size="large" fullWidth>
          Usar este horário
        </Button>
      )}
      {chosen && !canGoOn && (
        <p className={styles.missing}>Informe um CEP atendido para continuar.</p>
      )}
    </YourOrder>
  );
}

function Subtotal({ items }: { items: CartItem[] }) {
  const cents = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );

  return (
    <p className={styles.subtotal}>
      <span>Subtotal</span> <span>{formatPrice(cents)}</span>
    </p>
  );
}

/** With nothing in the cart there is no order to go on with. */
export function EmptyCartSummary({ slug }: { slug: string }) {
  return (
    <Button href={`/loja/${slug}#arranjos`} size="large" fullWidth>
      Escolher arranjos
    </Button>
  );
}
