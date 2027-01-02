import { formatPrice } from '../../lib/format-price';
import { Photo } from '../photo/photo';
import styles from './arrangement-list.module.css';

export interface Arrangement {
  id: string;
  name: string;
  quantity: number;
  /** `null` when there is no photo to show. */
  photoUrl: string | null;
  /** A line below the name, as "Com cartão". */
  detail?: string;
  /** Without it, no price is shown. */
  unitPriceCents?: number;
}

/** What is being bought, one line for each arrangement. */
export function ArrangementList({ items }: { items: Arrangement[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <Item key={item.id} {...item} />
      ))}
    </ul>
  );
}

function Item({ name, quantity, photoUrl, detail, unitPriceCents }: Arrangement) {
  return (
    <li className={styles.item}>
      {photoUrl ? (
        <Photo src={photoUrl} name="" className={styles.photo!} />
      ) : (
        <span className={styles.photo} aria-hidden />
      )}
      <div className={styles.text}>
        <strong>
          {quantity > 1 && `${quantity} × `}
          {name}
        </strong>
        {detail && <span className={styles.detail}>{detail}</span>}
      </div>
      {unitPriceCents !== undefined && (
        <span className={styles.price}>{formatPrice(unitPriceCents * quantity)}</span>
      )}
    </li>
  );
}
