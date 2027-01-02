import { MapPin } from 'lucide-react';
import styles from './storefront.module.css';
import { joinClasses } from '../../../lib/join-classes';
import { whatsappAddress } from '../../../lib/whatsapp-address';

interface StoreFooterProps {
  name: string;
  phone: string | null;
  pickupAddress: string | null;
}

/** No opening hours. */
export function StoreFooter({ name, phone, pickupAddress }: StoreFooterProps) {
  return (
    <footer className={styles.footer}>
      <div className={joinClasses(styles.content, styles.footerLines)}>
        <p className={styles.storeName}>{name}</p>
        {pickupAddress && (
          <p className={styles.address}>
            <MapPin aria-hidden />
            {pickupAddress}
          </p>
        )}
        {phone && (
          <a className={styles.talk} href={whatsappAddress(phone)}>
            Falar com a loja
          </a>
        )}
        <p className={styles.madeWith}>Feito com Florize</p>
      </div>
    </footer>
  );
}
