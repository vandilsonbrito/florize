import { Loading, Skeleton } from '../../../components/loading/loading';
import styles from './loading.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <Loading label="Carregando pedidos">
      <Skeleton width="90%" height="18px" />
      <Skeleton width="70%" height="18px" />
    </Loading>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <Loading label="Carregando os arranjos">
      <div className={styles.photos}>
        <ProductSkeleton />
        <ProductSkeleton />
      </div>
    </Loading>
  );
}

function ProductSkeleton() {
  return (
    <div className={styles.photo}>
      <Skeleton aspectRatio="4 / 5" />
      <Skeleton width="85%" height="16px" />
      <Skeleton width="45%" height="16px" />
    </div>
  );
}
