'use client';

import { Check, Mail, MapPin } from 'lucide-react';
import { useEffect } from 'react';
import type { Tracking } from '../../../../../pedido/[token]/read-tracking';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { Photo } from '../../../../../../components/photo/photo';
import { StatusBadge } from '../../../../../../components/status-badge/status-badge';
import { OrderFrame } from '../../../../../../components/store-frame/order-frame';
import { TwoColumns } from '../../../../../../components/two-columns/two-columns';
import { countArrangements, describeArrangements } from '../../../../../../lib/cart/cart';
import { todayIn } from '../../../../../../lib/date-texts';
import { getFirstName } from '../../../../../../lib/first-name';
import { describeConfirmed } from './confirmed-texts';
import { describeWindow } from './describe-window';
import { forgetPurchase } from './forget-purchase';
import { OrderAmounts } from './order-amounts';
import styles from './payment-confirmed.module.css';
import type { Payment } from './use-payment';

interface Props {
  token: string;
  payment: Payment;
  order: Tracking;
}

export function PaymentConfirmed({ token, payment, order }: Props) {
  const { id, timezone } = payment.store;
  useEffect(() => forgetPurchase(id, payment.code), [id, payment.code]);

  return (
    <OrderFrame store={order.store}>
      <main className={styles.main}>
        <TwoColumns
          tinted
          content={<Confirmation token={token} payment={payment} order={order} />}
          summary={<Summary order={order} timeZone={timezone} isSimulated={payment.isSimulated} />}
        />
      </main>
    </OrderFrame>
  );
}

function Confirmation({ token, payment, order }: Props) {
  const { slug, timezone } = payment.store;
  const { title, sentence } = describeConfirmed(order, todayIn(timezone));
  // `null` in a delivery, and once an unpublished store takes it away.
  const { pickupAddress } = order.store;

  return (
    <>
      <span className={styles.check}>
        <Check aria-hidden />
      </span>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.sentence}>
        {/* So that a line does not end between the number of the day and its month. */}
        {sentence.replace(/(\d+) de /, '$1\u00a0de\u00a0')}
      </p>
      {order.fulfillment === 'pickup' && pickupAddress && (
        <p className={styles.note}>
          <MapPin aria-hidden />
          Retirada: {pickupAddress}
        </p>
      )}
      <p className={styles.note}>
        <Mail aria-hidden />
        <span>Enviamos o link do pedido para {payment.buyerEmail}.</span>
      </p>
      <Button href={`/pedido/${token}`} size="large" fullWidth>
        Acompanhar pedido
      </Button>
      <Button href={`/loja/${slug}`} variant="quiet" fullWidth>
        Voltar para a loja
      </Button>
    </>
  );
}

function Summary({
  order,
  timeZone,
  isSimulated,
}: {
  order: Tracking;
  timeZone: string;
  isSimulated: boolean;
}) {
  const photoUrl = order.items[0]?.photoUrl;
  const count = describeArrangements(countArrangements(order.items));
  const forWhom = order.isBuyerRecipient ? '' : ` para ${getFirstName(order.recipientName)}`;

  return (
    <section className={styles.summary}>
      <StatusBadge status="confirmed" />
      <h2 className={styles.code}>Pedido {order.code}</h2>
      <div className={styles.what}>
        {photoUrl ? (
          <Photo src={photoUrl} name="" className={styles.photo!} />
        ) : (
          <span className={styles.photo} aria-hidden />
        )}
        <p>
          <strong>
            {count}
            {forWhom}
          </strong>
          <span>{describeWindow(order, timeZone)}</span>
        </p>
      </div>
      <OrderAmounts order={order} totalLabel="Total pago" />
      {isSimulated && <Alert tone="info" title="Pagamento simulado. Nada foi cobrado." />}
    </section>
  );
}
