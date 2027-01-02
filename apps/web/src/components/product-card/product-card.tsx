import Link from 'next/link';
import { Photo } from '../photo/photo';
import styles from './product-card.module.css';

export interface ProductCardProps {
  href: string;
  name: string;
  /** "R$ 189,00" */
  price: string;
  photo: { src: string };
  /** For a card that is on the screen as the page opens: its photo goes first. */
  eager?: boolean;
}

export function ProductCard({ href, name, price, photo, eager = false }: ProductCardProps) {
  return (
    // The page is built on each visit: asking for every one before a click would only cost.
    <Link href={href} className={styles.card} prefetch={false}>
      <span className={styles.frame}>
        <Photo
          className={styles.photo!}
          src={photo.src}
          name={name}
          lazy={!eager}
          priority={eager}
        />
      </span>
      <span className={styles.text}>
        <strong className={styles.name}>{name} </strong>
        <span className={styles.price}>{price}</span>
      </span>
    </Link>
  );
}
