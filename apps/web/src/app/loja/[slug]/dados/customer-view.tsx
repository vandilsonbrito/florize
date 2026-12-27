'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Loading } from '../../../../components/loading/loading';
import type { CartItem } from '../../../../lib/cart/cart';
import { useCart } from '../../../../lib/cart/use-cart';
import { readTimeChoice, saveTimeChoice } from '../../../../lib/time-choice';
import { EmptyCart } from '../carrinho/empty-cart';
import type { Store } from '../read-store';
import type { ListedProduct } from '../storefront-products';
import { isComplete } from './chosen-time';
import { CustomerForm } from './customer-form';
import styles from './customer.module.css';

interface Props {
  slug: string;
  store: Store;
  suggestions: ListedProduct[];
}

export function CustomerView({ slug, store, suggestions }: Props) {
  const { items } = useCart(store.id);
  const title = useRef<HTMLHeadingElement>(null);

  // The cart is in the browser: the server must not say that it is empty.
  if (!items) return <Waiting />;
  if (items.length === 0) {
    return (
      <main className={styles.empty}>
        <EmptyCart slug={slug} suggestions={suggestions} titleRef={title} />
      </main>
    );
  }
  return <ChosenTime slug={slug} store={store} items={items} />;
}

/** Without a time to deliver or pick up at, there is nothing to fill in yet. */
function ChosenTime({ slug, store, items }: { slug: string; store: Store; items: CartItem[] }) {
  const router = useRouter();
  // Read once, and only in the browser: this is drawn after the cart is read.
  const [choice, setChoice] = useState(() => readTimeChoice(store.id));
  const complete = isComplete(choice, store) ? choice : null;

  useEffect(() => {
    if (!complete) router.replace(`/loja/${slug}/horario`);
  }, [complete, router, slug]);

  if (!complete) return <Waiting />;
  function changeFee(feeCents: number) {
    const changed = { ...complete!, feeCents };
    saveTimeChoice(store.id, changed);
    setChoice(changed);
  }

  return (
    <CustomerForm
      slug={slug}
      storeId={store.id}
      items={items}
      choice={complete}
      isPaymentSimulated={store.isPaymentSimulated}
      onFeeChange={changeFee}
    />
  );
}

function Waiting() {
  return (
    <main className={styles.loading}>
      <Loading label="Carregando seus dados" />
    </main>
  );
}
