'use client';

import { ArrowLeft } from 'lucide-react';
import { IconButton } from '../../../../../../components/icon-button/icon-button';
import { Logo } from '../../../../../../components/logo/logo';
import { PaymentExpired } from './payment-expired';
import { PaymentWaiting } from './payment-waiting';
import styles from './payment.module.css';
import { usePayment, type Payment } from './use-payment';

export function PaymentView({ token, first }: { token: string; first: Payment }) {
  const { payment, hasFailed, ask } = usePayment(token, first);
  // Only the server says that it expired, never the clock of the browser.
  const isExpired = payment.status === 'expired';
  const store = `/loja/${payment.store.slug}`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton
          href={`${store}/${isExpired ? 'horario' : 'dados'}`}
          label="Voltar"
          icon={<ArrowLeft />}
        />
        <span className={styles.heading}>Pagamento</span>
        <Logo variant="simbolo" height={32} />
      </header>
      {isExpired ? (
        <PaymentExpired payment={payment} />
      ) : (
        <PaymentWaiting payment={payment} hasFailed={hasFailed} ask={ask} />
      )}
    </div>
  );
}
