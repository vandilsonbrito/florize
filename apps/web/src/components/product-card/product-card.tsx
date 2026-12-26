import Link from 'next/link';
import { Photo } from '../photo/photo';
import styles from './product-card.module.css';

export interface ProductCardProps {
  href: string;
  name: string;
  /** "R$ 189,00" */
  price: string;
  photo: { src: string };
}

export function ProductCard({ href, name, price, photo }: ProductCardProps) {
  return (
    // The page is built on each visit: asking for every one before a click would only cost.
    <Link href={href} className={styles.card} prefetch={false}>
      <span className={styles.frame}>
        <Photo className={styles.photo!} src={photo.src} name={name} lazy />
      </span>
      <span className={styles.text}>
        <strong className={styles.name}>{name} </strong>
        <span className={styles.price}>{price}</span>
      </span>
    </Link>
  );
}
