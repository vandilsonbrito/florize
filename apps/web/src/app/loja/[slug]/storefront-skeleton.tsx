import { Skeleton } from '../../../components/loading/loading';
import { Logo } from '../../../components/logo/logo';
import styles from './storefront-skeleton.module.css';

/** The shape of the page of the store while the arrangements load. */
export function StorefrontSkeleton() {
  return (
    <div role="status" className={styles.page}>
      <span className="visually-hidden">Carregando os arranjos</span>
      <Logo variant="principal" height={32} />
      <div className={styles.top}>
        <Skeleton width="82%" height="38px" />
        <Skeleton width="64%" height="38px" />
        <Skeleton width="92%" height="18px" />
        <Skeleton width="74%" height="18px" />
        <Skeleton height="50px" />
      </div>
      <div className={styles.list}>
        <Skeleton width="50%" height="28px" />
        <div className={styles.grid}>
          {[1, 2, 3, 4].map((card) => (
            <div key={card} className={styles.card}>
              <Skeleton aspectRatio="4 / 5" />
              <Skeleton width="85%" height="16px" />
              <Skeleton width="45%" height="16px" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
