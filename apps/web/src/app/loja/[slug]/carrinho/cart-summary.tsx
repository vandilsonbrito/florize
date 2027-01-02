import { CalendarCheck } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import { formatPrice } from '../../../../lib/format-price';
import styles from './cart.module.css';

/** What the cart adds up to, and the way to the next step. */
export function CartSummary({
  slots,
  subtotalCents,
  isChecking,
  blocked,
  onProceed,
}: {
  /** What preparing together asks for, with more than one arrangement. */
  slots: string | undefined;
  subtotalCents: number;
  isChecking: boolean;
  /** Why the customer cannot go on yet. */
  blocked: string | undefined;
  onProceed: () => void;
}) {
  return (
    <>
      <h2 className={styles.summaryTitle}>Resumo</h2>
      {slots && (
        <p className={styles.slots}>
          <CalendarCheck />
          {slots}
        </p>
      )}
      <p className={styles.subtotal}>
        <span>Subtotal</span> <span>{formatPrice(subtotalCents)}</span>
      </p>
      <p className={styles.note}>A taxa de entrega aparece na próxima etapa.</p>
      <p className={`${styles.note} ${styles.hold}`} role="status" id="cart-hold">
        {isChecking ? 'Conferindo os preços' : blocked}
      </p>
      <Button
        size="large"
        fullWidth
        disabled={isChecking || blocked !== undefined}
        aria-describedby="cart-hold"
        onClick={onProceed}
      >
        Escolher entrega e horário
      </Button>
    </>
  );
}
