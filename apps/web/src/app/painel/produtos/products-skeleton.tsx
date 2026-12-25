import { Loading, Skeleton } from '../../../components/loading/loading';
import { ProductsHeader } from './products-header';
import styles from './products.module.css';

// The head of the table and a few rows, with their heights.
const ROWS = ['40px', '80px', '80px', '80px', '80px', '80px'];

export function ProductsSkeleton() {
  return (
    <div className={styles.page}>
      <ProductsHeader />
      <Loading label="Carregando os produtos">
        {ROWS.map((height, index) => (
          <Skeleton key={index} height={height} />
        ))}
      </Loading>
    </div>
  );
}
