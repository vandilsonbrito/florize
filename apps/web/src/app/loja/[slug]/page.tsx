import { Suspense } from 'react';
import { Hero } from './hero';
import { MoreProducts } from './more-products';
import { readProducts } from './read-products';
import { readStore, type Store } from './read-store';
import { StoreFooter } from './store-footer';
import { StorefrontHeader } from './storefront-header';
import { StorefrontSkeleton } from './storefront-skeleton';
import styles from './storefront.module.css';

export default async function StorefrontPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <Suspense fallback={<StorefrontSkeleton />}>
      <Storefront slug={slug} store={store} />
    </Suspense>
  );
}

async function Storefront({ slug, store }: { slug: string; store: Store }) {
  const first = await readProducts(slug);

  return (
    <div className={styles.page}>
      <div id="inicio">
        <StorefrontHeader slug={slug} store={store} />
        <Hero slug={slug} />
      </div>
      <main>
        <section id="arranjos" className={styles.products} aria-labelledby="products-title">
          <div className={styles.content}>
            <h2 id="products-title" className={styles.sectionTitle}>
              Nossos arranjos
            </h2>
            {first.items.length === 0 ? (
              <p className={styles.empty}>Ainda não há arranjos à venda.</p>
            ) : (
              <MoreProducts slug={slug} first={first} />
            )}
          </div>
        </section>
      </main>
      <StoreFooter name={store.name} phone={store.phone} />
    </div>
  );
}
