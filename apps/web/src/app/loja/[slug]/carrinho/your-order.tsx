import { CalendarCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { ArrangementList } from '../../../../components/arrangement-list/arrangement-list';
import type { CartItem } from '../../../../lib/cart/cart';
import { formatDate, formatWindow } from '../../../../lib/date-texts';
import { usePriceCheck } from './use-price-check';
import styles from './your-order.module.css';

/** The summary of the steps between the cart and the payment. */
export function YourOrder({
  slug,
  items,
  children,
}: {
  slug: string;
  items: CartItem[];
  children: ReactNode;
}) {
  // The cart keeps no photo, as their addresses expire.
  const { offers } = usePriceCheck(slug, items);
  const arrangements = items.map((item) => ({
    id: item.id,
    name: item.name,
    quantity: item.quantity,
    photoUrl: offers.get(item.productId)?.photoUrl ?? null,
    detail: item.message ? 'Com cartão' : 'Sem cartão',
    unitPriceCents: item.seenPriceCents,
  }));

  return (
    <>
      <h2 className={styles.title}>Seu pedido</h2>
      {/* On a phone they were just seen in the cart, and the page is long enough. */}
      <div className={styles.arrangements}>
        <ArrangementList items={arrangements} />
      </div>
      {children}
    </>
  );
}

export function ChosenWhen({
  date,
  startsAt,
  endsAt,
}: {
  date: string;
  startsAt: string;
  endsAt: string;
}) {
  return (
    <p className={styles.when}>
      <CalendarCheck aria-hidden />
      <strong>
        {formatDate(date)}, das {formatWindow(startsAt, endsAt)}
      </strong>
    </p>
  );
}
