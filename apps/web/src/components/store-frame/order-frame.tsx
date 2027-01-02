import type { ReactNode } from 'react';
import type { Store } from '../../app/loja/[slug]/read-store';
import { joinClasses } from '../../lib/join-classes';
import { BackTitle, type Back } from './back-title';
import styles from './store-frame.module.css';
import { StoreLogo } from './store-logo';

interface Props {
  store: Pick<Store, 'name' | 'logoUrl' | 'brandColor'>;
  back?: Back;
  children: ReactNode;
}

/**
 * The brand of the store around a page of an order: no link, menu or cart, because the store may be
 * unpublished and the order is already made.
 */
export function OrderFrame({ store, back, children }: Props) {
  return (
    <div className={styles.frame} data-brand={store.brandColor}>
      <header className={joinClasses(styles.header, back && styles.inner)}>
        <div className={styles.bar}>
          {back && <BackTitle {...back} />}
          <span className={styles.brand}>
            <StoreLogo name={store.name} url={store.logoUrl} />
          </span>
        </div>
      </header>
      {children}
    </div>
  );
}
