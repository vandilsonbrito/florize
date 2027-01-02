import Link from 'next/link';
import { Logo } from '../../../components/logo/logo';
import { CartLink } from './cart-link';
import type { Store } from './read-store';
import styles from './storefront-header.module.css';
import { whatsappAddress } from '../../../lib/whatsapp-address';

export function StorefrontHeader({ slug, store }: { slug: string; store: Store }) {
  return (
    <header className={styles.header}>
      <span className={styles.logo}>
        <Logo variant="principal" height={32} />
      </span>
      {/* On a phone the same places are reached by the buttons of the top. */}
      <nav className={styles.menu} aria-label="Menu da loja">
        <a href="#inicio" aria-current="page">
          Início
        </a>
        <a href="#arranjos">Arranjos</a>
        <Link href={`/loja/${slug}/horario`}>Horários</Link>
        {store.phone && <a href={whatsappAddress(store.phone)}>Contato</a>}
      </nav>
      <CartLink storeId={store.id} href={`/loja/${slug}/carrinho`} />
    </header>
  );
}
