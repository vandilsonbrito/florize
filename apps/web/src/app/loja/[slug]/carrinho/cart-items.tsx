import { CalendarClock } from 'lucide-react';
import type { Ref } from 'react';
import { Button } from '../../../../components/button/button';
import { countArrangements, MAX_ARRANGEMENTS, subtotalCents } from '../../../../lib/cart/cart';
import type { CartItem } from '../../../../lib/cart/cart';
import { describeCart, describeSlots, LIMIT_TEXT } from '../../../../lib/cart/cart-texts';
import { formatPrice } from '../../../../lib/format-price';
import { CartLine } from './cart-line';
import styles from './cart.module.css';

export interface CartItemsProps {
  slug: string;
  items: CartItem[];
  titleRef: Ref<HTMLHeadingElement>;
  onQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}

export function CartItems({ slug, items, titleRef, onQuantity, onRemove }: CartItemsProps) {
  const count = countArrangements(items);
  const slots = describeSlots(count);
  const subtotal = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );

  return (
    <>
      <div className={styles.content}>
        <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
          {describeCart(count)}
        </h1>
        <ul className={styles.items} aria-label="Itens do carrinho">
          {items.map((item) => (
            <CartLine
              key={item.id}
              slug={slug}
              item={item}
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
        <Button href={`/loja/${slug}/horario`} size="large" fullWidth>
          Escolher entrega e horário
        </Button>
      </div>
    </>
  );
}
