import { ProductCard } from '../../../components/product-card/product-card';
import { formatPrice } from '../../../lib/format-price';
import type { ListedProduct } from './storefront-products';
import styles from './product-grid.module.css';

// The first row of a phone, where one of its photos is the largest thing of the page.
const FIRST_ROW = 2;

export function ProductGrid({ slug, items }: { slug: string; items: ListedProduct[] }) {
  return (
    <ul className={styles.grid}>
      {items.map((item, index) => (
        <li key={item.id}>
          <ProductCard
            href={`/loja/${slug}/produtos/${item.id}`}
            name={item.name}
            price={formatPrice(item.priceCents)}
            photo={{ src: item.photoUrl }}
            eager={index < FIRST_ROW}
          />
        </li>
      ))}
    </ul>
  );
}
