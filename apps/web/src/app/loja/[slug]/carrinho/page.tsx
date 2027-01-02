import type { Metadata } from 'next';
import { StoreFrame } from '../../../../components/store-frame/store-frame';
import { readStore } from '../read-store';
import { CartView } from './cart-view';
import { readSuggestions } from './read-suggestions';
import styles from './cart.module.css';

export const metadata: Metadata = { title: 'Carrinho' };

// Anything else could change the address of the link.
const PRODUCT_ID = /^[A-Za-z0-9-]+$/;
export default async function CartPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ de?: string }>;
}) {
  const { slug } = await params;
  const store = await readStore(slug);
  // The arrangement the person was looking at, if any.
  const { de } = await searchParams;
  const from = typeof de === 'string' && PRODUCT_ID.test(de) ? `/produtos/${de}` : '';

  return (
    <StoreFrame
      slug={slug}
      store={store}
      back={{ href: `/loja/${slug}${from}`, label: 'Voltar', title: 'Carrinho' }}
    >
      <div className={styles.wide}>
        <CartView slug={slug} storeId={store.id} suggestions={await readSuggestions(slug)} />
      </div>
    </StoreFrame>
  );
}
