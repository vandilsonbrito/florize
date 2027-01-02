'use client';

import { ShoppingBag } from 'lucide-react';
import { IconButton } from '../../../components/icon-button/icon-button';
import { countArrangements, describeArrangements } from '../../../lib/cart/cart';
import { useCart } from '../../../lib/cart/use-cart';
import styles from './cart-link.module.css';

function describeLink(count: number): string {
  if (count === 0) return 'Abrir o carrinho';
  return `Abrir o carrinho, ${describeArrangements(count)}`;
}

/** The icon of the cart, with how many arrangements it has. */
export function CartLink({ storeId, href }: { storeId: string; href: string }) {
  const { items } = useCart(storeId);
  const count = countArrangements(items ?? []);

  return (
    <span className={styles.cart}>
      <IconButton href={href} label={describeLink(count)} icon={<ShoppingBag />} />
      {count > 0 && (
        <span className={styles.count} aria-hidden="true">
          {count}
        </span>
      )}
    </span>
  );
}
