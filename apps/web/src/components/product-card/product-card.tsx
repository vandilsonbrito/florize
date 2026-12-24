import Link from 'next/link';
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
    <Link href={href} className={styles.card}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the photos come from another server, in their final size */}
      <img className={styles.photo} src={photo.src} alt="" />
      <span className={styles.text}>
        <strong className={styles.name}>{name} </strong>
        <span className={styles.price}>{price}</span>
      </span>
    </Link>
  );
}
