import { CalendarCheck } from 'lucide-react';
import type { Tracking } from '../../../../../pedido/[token]/read-tracking';
import { ArrangementList } from '../../../../../../components/arrangement-list/arrangement-list';
import { describeWindow } from './describe-window';
import { OrderAmounts } from './order-amounts';
import styles from './payment.module.css';

/**
 * What is being paid for. Built on the server, so that who receives it and what the card says never
 * reach the browser.
 */
export function PaymentSummary({ order }: { order: Tracking }) {
  const items = order.items.map(({ id, productName, quantity, photoUrl, hasMessage }) => ({
    id,
    name: productName,
    quantity,
    photoUrl,
    detail: hasMessage ? 'Com cartão' : 'Sem cartão',
  }));

  return (
    <section className={styles.summary}>
      <h2 className={styles.code}>Pedido {order.code}</h2>
      <ArrangementList items={items} />
      <p className={styles.when}>
        <CalendarCheck aria-hidden />
        {describeWindow(order, order.store.timezone)}
      </p>
      <OrderAmounts order={order} totalLabel="Total" />
    </section>
  );
}
