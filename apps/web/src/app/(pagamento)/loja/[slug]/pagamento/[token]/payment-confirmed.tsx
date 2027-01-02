'use client';

import { Check, Mail, MapPin } from 'lucide-react';
import { useEffect } from 'react';
import type { Tracking } from '../../../../../pedido/[token]/read-tracking';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { Photo } from '../../../../../../components/photo/photo';
import { StatusBadge } from '../../../../../../components/status-badge/status-badge';
import { countArrangements, describeArrangements } from '../../../../../../lib/cart/cart';
import { formatDate, formatWindow, todayIn } from '../../../../../../lib/date-texts';
import { getFirstName } from '../../../../../../lib/first-name';
import { formatPrice } from '../../../../../../lib/format-price';
import { describeConfirmed } from './confirmed-texts';
import { forgetPurchase } from './forget-purchase';
import styles from './payment-confirmed.module.css';
import type { Payment } from './use-payment';

interface Props {
  token: string;
  payment: Payment;
  order: Tracking;
}

export function PaymentConfirmed({ token, payment, order }: Props) {
  const { id, slug, timezone } = payment.store;
  useEffect(() => forgetPurchase(id, payment.code), [id, payment.code]);
  const today = todayIn(timezone);
  const { title, sentence } = describeConfirmed(order, today);

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.hero}>
          <p className={styles.store}>{order.store.name}</p>
          <span className={styles.check}>
            <Check aria-hidden />
          </span>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.sentence}>
            {/* So that a line does not end between the number of the day and its month. */}
            {sentence.replace(/(\d+) de /, '$1\u00a0de\u00a0')}
          </p>
        </div>
        <div className={styles.content}>
          <StatusBadge status="confirmed" />
          <Summary order={order} today={today} />
          <Values order={order} />
          <Notes payment={payment} order={order} />
        </div>
        <div className={styles.footer}>
          <Button href={`/pedido/${token}`} size="large" fullWidth>
            Acompanhar pedido
          </Button>
          <Button href={`/loja/${slug}`} variant="quiet" fullWidth>
            Voltar para a loja
          </Button>
        </div>
      </main>
    </div>
  );
}

const countUnits = (order: Tracking): string =>
  describeArrangements(countArrangements(order.items));

function Summary({ order, today }: { order: Tracking; today: string }) {
  const photoUrl = order.items[0]?.photoUrl;
  const forWhom = order.isBuyerRecipient ? '' : ` para ${getFirstName(order.recipientName)}`;

  return (
    <div className={styles.summary}>
      {photoUrl ? (
        <Photo src={photoUrl} name="" className={styles.photo!} />
      ) : (
        <span className={styles.photo} aria-hidden />
      )}
      <div>
        <h2 className={styles.code}>Pedido {order.code}</h2>
        <p>
          {countUnits(order)}
          {forWhom}
        </p>
        <p>
          {order.date === today ? 'hoje' : formatDate(order.date)},{' '}
          {formatWindow(order.startsAt, order.endsAt)}
        </p>
      </div>
    </div>
  );
}

function Values({ order }: { order: Tracking }) {
  return (
    <dl className={styles.values}>
      <div>
        <dt>{countUnits(order)}</dt>
        <dd>{formatPrice(order.itemsTotalCents)}</dd>
      </div>
      {order.fulfillment === 'delivery' && (
        <div>
          <dt>Entrega</dt>
          <dd>{formatPrice(order.deliveryFeeCents)}</dd>
        </div>
      )}
      <div className={styles.total}>
        <dt>Total pago</dt>
        <dd>{formatPrice(order.totalCents)}</dd>
      </div>
    </dl>
  );
}

function Notes({ payment, order }: { payment: Payment; order: Tracking }) {
  // `null` in a delivery, and once an unpublished store takes it away.
  const { pickupAddress } = order.store;

  return (
    <div className={styles.notes}>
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
      {payment.isSimulated && <Alert tone="info" title="Pagamento simulado. Nada foi cobrado." />}
    </div>
  );
}
