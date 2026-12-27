import { Hourglass, ShoppingBag } from 'lucide-react';
import { useEffect } from 'react';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { ScreenState } from '../../../../../../components/screen-state/screen-state';
import { StatusBadge } from '../../../../../../components/status-badge/status-badge';
import { readCustomerData } from '../../../../../../lib/customer-data';
import { formatClock } from '../../../../../../lib/date-texts';
import { forgetPurchaseKey } from '../../../../../../lib/purchase-key';
import { useIsReady } from '../../../../../../lib/use-is-ready';
import styles from './payment.module.css';
import type { Payment } from './use-payment';

export function PaymentExpired({ payment }: { payment: Payment }) {
  const { id, slug, timezone } = payment.store;
  // The data are in the tab that bought: the server does not know them.
  const hasData = useIsReady() && readCustomerData(id) !== null;
  // The key of an expired order is refused from now on.
  useEffect(() => forgetPurchaseKey(id), [id]);

  return (
    <main className={styles.expired}>
      <div className={styles.content}>
        <ScreenState
          icon={<Hourglass />}
          title="Sua reserva de 20 minutos terminou"
          action={<StatusBadge status="expired" />}
        >
          O pagamento não chegou até {formatClock(payment.reservationEndsAt, timezone)}, então o
          horário voltou a ficar disponível. Nada foi cobrado.
        </ScreenState>
        {hasData && (
          <p className={styles.kept}>
            <ShoppingBag aria-hidden />
            Seu carrinho e os dados de entrega continuam salvos.
          </p>
        )}
        {/* A simulated payment takes no money and sends no e-mail. */}
        {!payment.isSimulated && (
          <Alert tone="info" title="Já pagou?">
            {/* U+2011 is a hyphen that does not break the line. */}
            {
              'Se o Pix saiu da sua conta, espere um pouco. Vamos conferir e avisar por e\u2011mail.'
            }
          </Alert>
        )}
      </div>
      <div className={styles.footer}>
        <Button href={`/loja/${slug}/horario`} size="large" fullWidth>
          Escolher horário de novo
        </Button>
        <Button href={`/loja/${slug}/carrinho`} variant="secondary" size="large" fullWidth>
          Ver carrinho
        </Button>
      </div>
    </main>
  );
}
