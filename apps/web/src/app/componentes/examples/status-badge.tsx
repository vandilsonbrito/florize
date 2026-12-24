import { StatusBadge } from '../../../components/status-badge/status-badge';
import styles from './status-badge.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.row}>
      <StatusBadge status="pending_payment" />
      <StatusBadge status="confirmed" />
      <StatusBadge status="in_preparation" />
      <StatusBadge status="ready" />
      <StatusBadge status="out_for_delivery" />
      <StatusBadge status="completed" />
      <StatusBadge status="expired" />
      <StatusBadge status="cancelled" />
      <StatusBadge status="refund_pending" />
      <StatusBadge status="refunded" />
      <StatusBadge status="refund_failed" />
    </div>
  );
}

/** What the capture does not show. The refund goes next to the status of the order. */
export function ExtraExample() {
  return (
    <div className={styles.row}>
      <StatusBadge status="cancelled" />
      <StatusBadge status="refund_failed" />
    </div>
  );
}
