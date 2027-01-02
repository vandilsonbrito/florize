import { Suspense } from 'react';
import { StoreFrame } from '../../../components/store-frame/store-frame';
import { Hero } from './hero';
import { MoreProducts } from './more-products';
import { readProducts } from './read-products';
import { readStore } from './read-store';
import { StoreFooter } from './store-footer';
import { StorefrontSkeleton } from './storefront-skeleton';
import styles from './storefront.module.css';

export default async function StorefrontPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await readStore(slug);

  return (
    <StoreFrame slug={slug} store={store} current="Início">
      <div className={styles.page}>
        {/* Outside the wait, so that the photo of the top is painted before the list asks for its own. */}
        <Hero slug={slug} />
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
        <StoreFooter {...store} />
      </div>
    </StoreFrame>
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
