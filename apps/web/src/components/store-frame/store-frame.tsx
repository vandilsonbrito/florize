import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Store } from '../../app/loja/[slug]/read-store';
import { joinClasses } from '../../lib/join-classes';
import { whatsappAddress } from '../../lib/whatsapp-address';
import { IconButton } from '../icon-button/icon-button';
import { CartLink } from './cart-link';
import styles from './store-frame.module.css';
import { StoreLogo } from './store-logo';

interface Props {
  slug: string;
  store: Store;
  /** The place of the menu where the person is. */
  current?: 'Início' | 'Arranjos' | 'Horários';
  /**
   * On every page but the one of the store. On a phone, the way back and the name of the page take
   * the place of the menu and of the cart.
   */
  back?: { href: string; label: string; title: string };
  children: ReactNode;
}

/** The brand of the store around one of its pages. */
export function StoreFrame({ slug, store, current, back, children }: Props) {
  const home = `/loja/${slug}`;

  return (
    <div className={styles.frame} data-brand={store.brandColor}>
      <header id="inicio" className={joinClasses(styles.header, back && styles.inner)}>
        <div className={styles.bar}>
          {back && (
            <div className={styles.back}>
              <IconButton href={back.href} label={back.label} icon={<ArrowLeft />} />
              <span>{back.title}</span>
            </div>
          )}
          <Link href={home} className={styles.brand}>
            <StoreLogo name={store.name} url={store.logoUrl} />
          </Link>
          <Menu home={home} phone={store.phone} current={current} isOnStorePage={!back} />
          <span className={styles.cart}>
            <CartLink storeId={store.id} href={`${home}/carrinho`} />
          </span>
        </div>
      </header>
      {children}
    </div>
  );
}

interface MenuProps {
  home: string;
  phone: string | null;
  current: Props['current'];
  isOnStorePage: boolean;
}

function Menu({ home, phone, current, isOnStorePage }: MenuProps) {
  const mark = (name: Props['current']) => (current === name ? 'page' : undefined);

  return (
    <nav className={styles.menu} aria-label="Menu da loja">
      {/* On the page of the store, these two only scroll it. */}
      {isOnStorePage ? (
        <>
          <a href="#inicio" aria-current={mark('Início')}>
            Início
          </a>
          <a href="#arranjos">Arranjos</a>
        </>
      ) : (
        <>
          <Link href={home}>Início</Link>
          <Link href={`${home}#arranjos`} aria-current={mark('Arranjos')}>
            Arranjos
          </Link>
        </>
      )}
      <Link href={`${home}/horario`} aria-current={mark('Horários')}>
        Horários
      </Link>
      {phone && <a href={whatsappAddress(phone)}>Contato</a>}
    </nav>
  );
}
