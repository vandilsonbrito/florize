import { MapPin, MessageCircle } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { ArrangementList } from '../../../components/arrangement-list/arrangement-list';
import { StatusBadge } from '../../../components/status-badge/status-badge';
import { OrderFrame } from '../../../components/store-frame/order-frame';
import { buildOrderTimeline } from '../../../components/timeline/build-order-timeline';
import { ORDER_STEP_ICONS } from '../../../components/timeline/order-step-icons';
import { Timeline } from '../../../components/timeline/timeline';
import { TwoColumns } from '../../../components/two-columns/two-columns';
import { formatRecentMoment, todayIn } from '../../../lib/date-texts';
import { getFirstName } from '../../../lib/first-name';
import { formatPrice } from '../../../lib/format-price';
import { whatsappAddress } from '../../../lib/whatsapp-address';
import { StoreFooter } from '../../loja/[slug]/store-footer';
import type { Tracking } from './read-tracking';
import styles from './tracking.module.css';
import {
  CHANGE_NOTICE,
  describeStatus,
  showsChangeNotice,
  talkMessage,
  type TrackedStatus,
} from './tracking-texts';

interface Props {
  order: Tracking;
  status: TrackedStatus;
}

export function OrderTracking({ order, status }: Props) {
  const { store } = order;

  return (
    <OrderFrame store={store}>
      <main className={styles.main}>
        <Situation order={order} status={status} />
        <TwoColumns
          tinted
          content={<Progress order={order} status={status} />}
          summary={
            <>
              <Contents order={order} />
              <Talk order={order} status={status} />
            </>
          }
        />
      </main>
      {/* The address of a delivery may be the home of someone: only a pickup shows it. */}
      <StoreFooter
        name={store.name}
        phone={store.phone}
        pickupAddress={order.fulfillment === 'pickup' ? store.pickupAddress : null}
      />
    </OrderFrame>
  );
}

function Situation({ order, status }: Props) {
  const { store } = order;
  const { title, sentence, agreed } = describeStatus(
    { ...order, status, storeName: store.name },
    todayIn(store.timezone),
  );

  return (
    <div className={styles[status]}>
      <div className={styles.situation}>
        <StatusBadge status={status} />
        <h1 className={styles.title}>{title}</h1>
        <p>{sentence}</p>
        {agreed && <p>{agreed}</p>}
      </div>
    </div>
  );
}

function Progress({ order, status }: Props) {
  const { timezone } = order.store;
  const details = Object.fromEntries(
    order.history.map((change) => [change.status, formatRecentMoment(change.at, timezone)]),
  );
  const steps = buildOrderTimeline({ status, fulfillment: order.fulfillment, details });

  return (
    <section className={styles.progress}>
      <h2 className={styles.heading}>Pedido {order.code}</h2>
      <Timeline steps={steps.map((step) => ({ ...step, icon: ORDER_STEP_ICONS[step.label] }))} />
    </section>
  );
}

function Contents({ order }: { order: Tracking }) {
  const card = order.isBuyerRecipient
    ? 'Com cartão'
    : `Com cartão para ${getFirstName(order.recipientName)}`;
  const items = order.items.map(({ id, productName, quantity, photoUrl, hasMessage }) => ({
    id,
    name: productName,
    quantity,
    photoUrl,
    detail: hasMessage ? card : undefined,
  }));

  return (
    <section className={styles.contents}>
      <h2 className={styles.heading}>O que vai</h2>
      <ArrangementList items={items} />
      <Destination order={order} />
      <p className={styles.total}>
        <span>Total pago</span>
        <span>{formatPrice(order.totalCents)}</span>
      </p>
    </section>
  );
}

function Destination({ order }: { order: Tracking }) {
  const { pickupAddress } = order.store;
  const isPickup = order.fulfillment === 'pickup';
  // An unpublished store may have taken its address away.
  if (isPickup && !pickupAddress) return null;

  return (
    <p className={styles.destination}>
      <MapPin aria-hidden />
      {isPickup
        ? `Retirada: ${pickupAddress}`
        : `Entrega para ${order.recipientName}, no ${order.neighborhood}`}
    </p>
  );
}

function Talk({ order, status }: Props) {
  const { phone } = order.store;
  // Without a phone there is no one to talk to, so the notice goes too.
  if (!phone) return null;

  return (
    <div className={styles.talk}>
      {showsChangeNotice(status, order.fulfillment) && <p>{CHANGE_NOTICE}</p>}
      <Button
        href={whatsappAddress(phone, talkMessage(order.code))}
        variant="secondary"
        size="large"
        fullWidth
        icon={<MessageCircle />}
      >
        Falar com a loja
      </Button>
    </div>
  );
}
