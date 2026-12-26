import { CalendarClock } from 'lucide-react';
import type { Ref } from 'react';
import { Alert } from '../../../../components/alert/alert';
import { Button } from '../../../../components/button/button';
import { countArrangements, MAX_ARRANGEMENTS, subtotalCents } from '../../../../lib/cart/cart';
import type { CartItem } from '../../../../lib/cart/cart';
import {
  describeBlocked,
  describeCart,
  describeSlots,
  LIMIT_TEXT,
} from '../../../../lib/cart/cart-texts';
import { formatPrice } from '../../../../lib/format-price';
import { CartLine } from './cart-line';
import styles from './cart.module.css';
import type { CheckStatus, Offers } from './use-price-check';

export interface CartItemsProps {
  slug: string;
  items: CartItem[];
  titleRef: Ref<HTMLHeadingElement>;
  check: { offers: Offers; status: CheckStatus };
  onRetry: () => void;
  onProceed: () => void;
  onQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}

export function CartItems(props: CartItemsProps) {
  const { slug, items, titleRef, check, onQuantity, onRemove, onRetry, onProceed } = props;
  const count = countArrangements(items);
  const slots = describeSlots(count);
  const offerOf = (item: CartItem) => check.offers.get(item.productId);
  const onSale = items.filter((item) => offerOf(item) !== null);
  const blocked = describeBlocked(items.length - onSale.length);
  const subtotal = subtotalCents(
    onSale.map((item) => ({
      quantity: item.quantity,
      priceCents: offerOf(item)?.priceCents ?? item.seenPriceCents,
    })),
  );

  return (
    <>
      <div className={styles.content}>
        <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
          {describeCart(count)}
        </h1>
        {check.status === 'failed' && (
          <div className={styles.failed}>
            <Alert
              tone="attention"
              title="Não foi possível confirmar os preços"
              actions={
                <Button variant="outline" onClick={onRetry}>
                  Tentar de novo
                </Button>
              }
            >
              Você pode seguir: eles são conferidos de novo antes da reserva.
            </Alert>
          </div>
        )}
        <ul className={styles.items} aria-label="Itens do carrinho">
          {items.map((item) => (
            <CartLine
              key={item.id}
              slug={slug}
              item={item}
              offer={offerOf(item)}
              max={MAX_ARRANGEMENTS - count + item.quantity}
              onQuantity={(quantity) => onQuantity(item.id, quantity)}
              onRemove={() => onRemove(item.id)}
            />
          ))}
        </ul>
        {count >= MAX_ARRANGEMENTS && (
          <p className={styles.limit} role="status">
            {LIMIT_TEXT}
          </p>
        )}
        {slots && (
          <p className={styles.slots}>
            <CalendarClock />
            {slots}
          </p>
        )}
      </div>
      <div className={styles.footer}>
        <p className={styles.subtotal}>
          <span>Subtotal</span> <span>{formatPrice(subtotal)}</span>
        </p>
        <p className={styles.note}>A taxa de entrega aparece na próxima etapa.</p>
        <p className={`${styles.note} ${styles.hold}`} role="status" id="cart-hold">
          {check.status === 'checking' ? 'Conferindo os preços' : blocked}
        </p>
        <Button
          size="large"
          fullWidth
          disabled={check.status === 'checking' || blocked !== undefined}
          aria-describedby="cart-hold"
          onClick={onProceed}
        >
          Escolher entrega e horário
        </Button>
      </div>
    </>
  );
}
