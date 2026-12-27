import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { IconButton } from '../../../../components/icon-button/icon-button';
import { Logo } from '../../../../components/logo/logo';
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
