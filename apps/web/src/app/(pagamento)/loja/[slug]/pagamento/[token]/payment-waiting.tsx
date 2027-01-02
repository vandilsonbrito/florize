import { useState, type ReactNode } from 'react';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { CheckoutSteps } from '../../../../../../components/checkout-steps/checkout-steps';
import { PaymentDeadline } from '../../../../../../components/payment-deadline/payment-deadline';
import { TwoColumns } from '../../../../../../components/two-columns/two-columns';
import { formatClock } from '../../../../../../lib/date-texts';
import styles from './payment.module.css';
import { SimulatePayment } from './simulate-payment';
import type { Payment } from './use-payment';

export function PaymentWaiting({
  token,
  payment,
  hasFailed,
  ask,
  onConfirmed,
  summary,
}: {
  token: string;
  payment: Payment;
  hasFailed: boolean;
  ask: () => void;
  onConfirmed: (body: unknown) => void;
  summary: ReactNode;
}) {
  const { paymentEndsAt } = payment;
  // The countdown reached zero with the page open.
  const [hasRunOut, setRunOut] = useState(false);
  // Without a page of payment, or after its time, the api refuses the simulation.
  const canSimulate =
    payment.status === 'pending_payment' &&
    payment.isSimulated &&
    paymentEndsAt !== null &&
    Date.parse(payment.serverNow) < Date.parse(paymentEndsAt) &&
    !hasRunOut;

  function expire() {
    setRunOut(true);
    ask();
  }

  const wait = (
    <>
      <CheckoutSteps current={3} />
      <h1 className={styles.title}>Aguardando o pagamento</h1>
      {paymentEndsAt && (
        <PaymentDeadline
          endsAt={paymentEndsAt}
          serverNow={payment.serverNow}
          title={`Pague até ${formatClock(paymentEndsAt, payment.store.timezone)}`}
          onExpire={expire}
        >
          Seu horário está reservado.
        </PaymentDeadline>
      )}
      {payment.isSimulated && <Alert tone="info" title="Pagamento simulado. Nada será cobrado." />}
      {canSimulate && <SimulatePayment token={token} onConfirmed={onConfirmed} />}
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
    </>
  );

  return (
    <main className={styles.main}>
      <TwoColumns tinted content={wait} summary={summary} />
    </main>
  );
}
