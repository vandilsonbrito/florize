'use client';

import { useLayoutEffect, useRef } from 'react';
import { Loading } from '../../../../components/loading/loading';
import { useCart } from '../../../../lib/cart/use-cart';
import type { ListedProduct } from '../storefront-products';
import { CartItems } from './cart-items';
import { EmptyCart } from './empty-cart';
import styles from './cart.module.css';

export function CartView({
  slug,
  storeId,
  suggestions,
}: {
  slug: string;
  storeId: string;
  suggestions: ListedProduct[];
}) {
  const cart = useCart(storeId);
  const title = useRef<HTMLHeadingElement>(null);
  const isRemoving = useRef(false);

  // The button that removed an item left with it: the focus goes to the title, which counts anew.
  useLayoutEffect(() => {
    if (!isRemoving.current) return;
    isRemoving.current = false;
    title.current?.focus();
  }, [cart.items]);

  function remove(id: string) {
    isRemoving.current = true;
    cart.remove(id);
  }

  // The server does not know the cart: it must not say that it is empty.
  if (!cart.items) {
    return (
      <main className={styles.loading}>
        <Loading label="Carregando o carrinho" />
      </main>
    );
  }

  return (
    <main className={styles.main}>
      {!cart.isKept && (
        <p className={styles.notKept} role="status">
          O carrinho não será guardado ao fechar a página.
        </p>
      )}
      {cart.items.length === 0 ? (
        <EmptyCart slug={slug} suggestions={suggestions} titleRef={title} />
      ) : (
        <CartItems
          slug={slug}
          items={cart.items}
          titleRef={title}
          onQuantity={cart.setQuantity}
          onRemove={remove}
        />
      )}
    </main>
  );
}
