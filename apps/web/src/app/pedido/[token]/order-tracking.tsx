import { MapPin, MessageCircle } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Logo } from '../../../components/logo/logo';
import { Photo } from '../../../components/photo/photo';
import { StatusBadge } from '../../../components/status-badge/status-badge';
import { buildOrderTimeline } from '../../../components/timeline/build-order-timeline';
import { ORDER_STEP_ICONS } from '../../../components/timeline/order-step-icons';
import { Timeline } from '../../../components/timeline/timeline';
import { formatRecentMoment, todayIn } from '../../../lib/date-texts';
import { getFirstName } from '../../../lib/first-name';
import { formatPrice } from '../../../lib/format-price';
import { joinClasses } from '../../../lib/join-classes';
import { whatsappAddress } from '../../../lib/whatsapp-address';
import type { TrackedItem, Tracking } from './read-tracking';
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
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo variant="principal" height={34} />
        <span className={styles.store}>{order.store.name}</span>
      </header>
      <main className={styles.main}>
        <Situation order={order} status={status} />
        <div className={styles.content}>
          <Progress order={order} status={status} />
          <Contents order={order} />
        </div>
        <Talk order={order} status={status} />
      </main>
    </div>
  );
}

function Situation({ order, status }: Props) {
  const { store } = order;
  const { title, sentence, agreed } = describeStatus(
    { ...order, status, storeName: store.name },
    todayIn(store.timezone),
  );

  return (
    <div className={joinClasses(styles.situation, styles[status])}>
      <StatusBadge status={status} />
      <h1 className={styles.title}>{title}</h1>
      <p>{sentence}</p>
      {agreed && <p>{agreed}</p>}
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
    <section>
      <h2 className={styles.heading}>Pedido {order.code}</h2>
      <Timeline steps={steps.map((step) => ({ ...step, icon: ORDER_STEP_ICONS[step.label] }))} />
    </section>
  );
}

function Contents({ order }: { order: Tracking }) {
  const card = order.isBuyerRecipient
    ? 'Com cartão'
    : `Com cartão para ${getFirstName(order.recipientName)}`;

  return (
    <section>
      <h2 className={styles.heading}>O que vai</h2>
      <ul className={styles.items}>
        {order.items.map((item) => (
          <Item key={item.id} item={item} card={card} />
        ))}
      </ul>
      <Destination order={order} />
      <p className={styles.total}>
        <span>Total pago</span>
        <span>{formatPrice(order.totalCents)}</span>
      </p>
    </section>
  );
}

function Item({ item, card }: { item: TrackedItem; card: string }) {
  return (
    <li className={styles.item}>
      {item.photoUrl ? (
        <Photo src={item.photoUrl} name="" className={styles.photo!} />
      ) : (
        <span className={styles.photo} aria-hidden />
      )}
      <div>
        <strong>
          {item.quantity > 1 && `${item.quantity} × `}
          {item.productName}
        </strong>
        {item.hasMessage && <span className={styles.card}>{card}</span>}
      </div>
    </li>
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
    <div className={styles.footer}>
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
