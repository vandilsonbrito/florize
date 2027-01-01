'use client';

import { ArrowLeft } from 'lucide-react';
import { IconButton } from '../../../../../../components/icon-button/icon-button';
import { Logo } from '../../../../../../components/logo/logo';
import { PaymentConfirmed } from './payment-confirmed';
import { PaymentExpired } from './payment-expired';
import { PaymentWaiting } from './payment-waiting';
import styles from './payment.module.css';
import { usePayment, type Payment } from './use-payment';

/** Every status that an order only reaches once it is paid. */
const CONFIRMED = new Set<Payment['status']>([
  'confirmed',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
]);

export function PaymentView({ token, first }: { token: string; first: Payment }) {
  const { payment, hasFailed, ask, receive } = usePayment(token, first);
  // Only the server says that it expired, never the clock of the browser.
  const isExpired = payment.status === 'expired';
  const isConfirmed = CONFIRMED.has(payment.status);
  const store = `/loja/${payment.store.slug}`;
  const back = isConfirmed ? store : `${store}/${isExpired ? 'horario' : 'dados'}`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton href={back} label="Voltar" icon={<ArrowLeft />} />
        <span className={styles.heading}>Pagamento</span>
        <Logo variant="simbolo" height={32} />
      </header>
      {isExpired && <PaymentExpired payment={payment} />}
      {isConfirmed && <PaymentConfirmed payment={payment} />}
      {!isExpired && !isConfirmed && (
        <PaymentWaiting
          token={token}
          payment={payment}
          hasFailed={hasFailed}
          ask={ask}
          onConfirmed={receive}
        />
      )}
    </div>
  );
}
