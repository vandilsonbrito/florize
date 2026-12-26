import { Suspense } from 'react';
import { Hero } from './hero';
import { MoreProducts } from './more-products';
import { readProducts } from './read-products';
import { readStore } from './read-store';
import { StoreFooter } from './store-footer';
import { StorefrontHeader } from './storefront-header';
import { StorefrontSkeleton } from './storefront-skeleton';
import styles from './storefront.module.css';

export default async function StorefrontPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <div className={styles.page}>
      {/* Outside the wait, so that the photo of the top is painted before the list asks for its own. */}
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
            <Suspense fallback={<StorefrontSkeleton />}>
              <Arrangements slug={slug} />
            </Suspense>
          </div>
        </section>
      </main>
      <StoreFooter name={store.name} phone={store.phone} />
    </div>
  );
}

async function Arrangements({ slug }: { slug: string }) {
  const first = await readProducts(slug);

  return first.items.length === 0 ? (
    <p className={styles.empty}>Ainda não há arranjos à venda.</p>
  ) : (
    <MoreProducts slug={slug} first={first} />
  );
}
