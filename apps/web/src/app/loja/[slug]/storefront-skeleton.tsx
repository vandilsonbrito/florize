import { Skeleton } from '../../../components/loading/loading';
import styles from './storefront-skeleton.module.css';

/** The shape of the list of the store while the arrangements load. */
export function StorefrontSkeleton() {
  return (
    <div role="status" className={styles.grid}>
      <span className="visually-hidden">Carregando os arranjos</span>
      {[1, 2, 3, 4].map((card) => (
        <div key={card} className={styles.card}>
          <Skeleton aspectRatio="4 / 5" />
          <Skeleton width="85%" height="16px" />
          <Skeleton width="45%" height="16px" />
        </div>
      ))}
    </div>
  );
}
