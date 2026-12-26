import styles from './storefront.module.css';
import { whatsappAddress } from './whatsapp-address';

/** No address until the store can turn off the pickup, and no opening hours. */
export function StoreFooter({ name, phone }: { name: string; phone: string | null }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.content}>
        <p className={styles.storeName}>{name}</p>
        {phone && (
          <a className={styles.talk} href={whatsappAddress(phone)}>
            Falar com a loja
          </a>
        )}
      </div>
    </footer>
  );
}
