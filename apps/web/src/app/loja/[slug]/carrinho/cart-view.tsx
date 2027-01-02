'use client';

import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';
import { Loading } from '../../../../components/loading/loading';
import { useCart } from '../../../../lib/cart/use-cart';
import type { ListedProduct } from '../storefront-products';
import { CartItems } from './cart-items';
import { EmptyCart } from './empty-cart';
import styles from './cart.module.css';
import { takeTitleFocus } from './title-focus';
import { usePriceCheck } from './use-price-check';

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
  const check = usePriceCheck(slug, cart.items ?? []);
  const router = useRouter();
  const title = useRef<HTMLHeadingElement>(null);
  const isRemoving = useRef(false);

  // The button that removed an item left with it: the focus goes to the title, which counts anew.
  useLayoutEffect(() => {
    if (!isRemoving.current) return;
    isRemoving.current = false;
    title.current?.focus();
  }, [cart.items]);

  // Also when the person came with a button that is not on this page.
  useLayoutEffect(() => {
    if (cart.items && takeTitleFocus()) title.current?.focus();
  }, [cart.items]);

  function remove(id: string) {
    isRemoving.current = true;
    cart.remove(id);
  }

  // Going on is what makes a new price the one the customer saw.
  function proceed() {
    const prices = new Map<string, number>();
    for (const [id, offer] of check.offers) if (offer) prices.set(id, offer.priceCents);
    cart.accept(prices);
    router.push(`/loja/${slug}/horario`);
  }

  function retry() {
    // The button that was used leaves the page.
    title.current?.focus();
    check.retry();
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
    <main className={cart.items.length === 0 ? styles.narrow : styles.main}>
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
          check={check}
          onQuantity={cart.setQuantity}
          onRemove={remove}
          onRetry={retry}
          onProceed={proceed}
        />
      )}
    </main>
  );
}
