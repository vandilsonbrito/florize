import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { CheckoutSteps } from '../../../../../../components/checkout-steps/checkout-steps';
import { PaymentDeadline } from '../../../../../../components/payment-deadline/payment-deadline';
import { formatClock } from '../../../../../../lib/date-texts';
import { formatPrice } from '../../../../../../lib/format-price';
import styles from './payment.module.css';
import type { Payment } from './use-payment';

export function PaymentWaiting({
  payment,
  hasFailed,
  ask,
}: {
  payment: Payment;
  hasFailed: boolean;
  ask: () => void;
}) {
  const { paymentEndsAt } = payment;

  return (
    <main className={styles.content}>
      <CheckoutSteps current={3} />
      <h1 className={styles.title}>Aguardando o pagamento</h1>
      {paymentEndsAt && (
        <PaymentDeadline
          endsAt={paymentEndsAt}
          serverNow={payment.serverNow}
          title={`Pague até ${formatClock(paymentEndsAt, payment.store.timezone)}`}
          onExpire={ask}
        >
          Seu horário está reservado.
        </PaymentDeadline>
      )}
      <p className={styles.total}>
        <span>Total</span>
        <span>{formatPrice(payment.totalCents)}</span>
      </p>
      {payment.isSimulated && <Alert tone="info" title="Pagamento simulado. Nada será cobrado." />}
      {hasFailed && (
        <Alert
          tone="error"
          title="Não foi possível atualizar o pagamento"
          actions={
            <Button variant="secondary" onClick={ask}>
              Tentar de novo
            </Button>
          }
        />
      )}
    </main>
  );
}
