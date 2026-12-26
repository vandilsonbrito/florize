import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../components/icon-button/icon-button';
import { Logo } from '../../../../components/logo/logo';
import { apiFetch } from '../../../../lib/api-fetch';
import { readStore } from '../read-store';
import type { ListedProduct, ProductPage } from '../storefront-products';
import { CartView } from './cart-view';
import styles from './cart.module.css';

export const metadata: Metadata = { title: 'Carrinho' };

// Anything else could change the address of the link.
const PRODUCT_ID = /^[A-Za-z0-9-]+$/;
const SUGGESTED = 2;

/** For an empty cart. They are not worth losing the cart over when they do not load. */
async function readSuggestions(slug: string): Promise<ListedProduct[]> {
  try {
    const response = await apiFetch(`/api/v1/stores/${slug}/products?page=1&pageSize=${SUGGESTED}`);
    return response.ok ? ((await response.json()) as ProductPage).items : [];
  } catch {
    return [];
  }
}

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
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton href={`/loja/${slug}${from}`} label="Voltar" icon={<ArrowLeft />} />
        <span className={styles.heading}>Carrinho</span>
        <Logo variant="simbolo" height={32} />
      </header>
      <CartView slug={slug} storeId={store.id} suggestions={await readSuggestions(slug)} />
    </div>
  );
}
