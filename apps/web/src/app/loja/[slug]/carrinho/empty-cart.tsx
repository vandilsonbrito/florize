import { ShoppingBag } from 'lucide-react';
import type { Ref } from 'react';
import { Button } from '../../../../components/button/button';
import { ProductGrid } from '../product-grid';
import type { ListedProduct } from '../storefront-products';
import styles from './cart.module.css';

export function EmptyCart({
  slug,
  suggestions,
  titleRef,
}: {
  slug: string;
  suggestions: ListedProduct[];
  titleRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <>
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>
          <ShoppingBag />
        </span>
        <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
          Seu carrinho está vazio
        </h1>
        <p>Escolha um arranjo e depois marque o dia e o horário.</p>
      </div>
      {suggestions.length > 0 && (
        <div className={styles.suggestions}>
          <ProductGrid slug={slug} items={suggestions} />
        </div>
      )}
      <div className={styles.footer}>
        <Button href={`/loja/${slug}`} size="large" fullWidth>
          Ver todos os arranjos
        </Button>
      </div>
    </>
  );
}
