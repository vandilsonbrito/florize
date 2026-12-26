import styles from './storefront.module.css';

/** No address until the store can turn off the pickup, and no opening hours. */
export function StoreFooter({ name }: { name: string }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <p className={styles.storeName}>{name}</p>
      </div>
    </footer>
  );
}
