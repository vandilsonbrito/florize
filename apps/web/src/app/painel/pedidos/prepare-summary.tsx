import { summarizeToPrepare, type DayOrder } from './day-orders';
import styles from './orders.module.css';

export function PrepareSummary({ orders }: { orders: DayOrder[] }) {
  const { total, products } = summarizeToPrepare(orders);

  return (
    <div className={styles.summary}>
      <p className={styles.total}>
        <strong>{total}</strong> {total === 1 ? 'arranjo' : 'arranjos'} para preparar
      </p>
      <ul className={styles.products}>
        {products.map(({ name, quantity }) => (
          <li key={name}>
            <strong>{quantity}</strong> {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
