import { ProductCard } from '../../../components/product-card/product-card';
import bouquet from '../photos/buque-astromelias-perto.webp';
import carnations from '../photos/cravos.jpg';
import tulips from '../photos/tulipas.jpg';
import zinnias from '../photos/zinias.jpg';
import styles from './product-card.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.sheet}>
      <ProductCard
        href="#buque-de-astromelias"
        name="Buquê de astromélias"
        price="R$ 189,00"
        photo={bouquet}
      />
      <ProductCard
        href="#zinias-do-campo"
        name="Zínias do campo"
        price="R$ 119,00"
        photo={zinnias}
      />
    </div>
  );
}

/** The three products of the document. */
export function ExtraExample() {
  return (
    <div className={styles.row}>
      <ProductCard
        href="#zinias-do-campo"
        name="Zínias do campo"
        price="R$ 119,00"
        photo={zinnias}
      />
      <ProductCard href="#cravos-rosa" name="Cravos rosa" price="R$ 129,00" photo={carnations} />
      <ProductCard href="#tulipas" name="Tulipas" price="R$ 159,00" photo={tulips} />
    </div>
  );
}
