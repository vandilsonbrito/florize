import { CircleCheck } from 'lucide-react';
import { useEffect } from 'react';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { ScreenState } from '../../../../../../components/screen-state/screen-state';
import { formatPrice } from '../../../../../../lib/format-price';
import { forgetPurchase } from './forget-purchase';
import styles from './payment.module.css';
import type { Payment } from './use-payment';

export function PaymentConfirmed({ payment }: { payment: Payment }) {
  const { id, slug } = payment.store;
  useEffect(() => forgetPurchase(id, payment.code), [id, payment.code]);

  return (
    <main className={styles.expired}>
      <div className={styles.content}>
        <ScreenState icon={<CircleCheck />} title="Seu pedido está confirmado">
          Pedido {payment.code}
        </ScreenState>
        <p className={styles.total}>
          <span>Total</span>
          <span>{formatPrice(payment.totalCents)}</span>
        </p>
        {payment.isSimulated && <Alert tone="info" title="Pagamento simulado. Nada foi cobrado." />}
      </div>
      <div className={styles.footer}>
        <Button href={`/loja/${slug}`} size="large" fullWidth>
          Voltar para a loja
        </Button>
      </div>
    </main>
  );
}
