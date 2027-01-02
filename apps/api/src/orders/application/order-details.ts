import type { SlotTime } from '../../scheduling/index.js';
import type { OrderPanelRepository } from '../infrastructure/order-panel.repository.js';

export interface OrderDetails extends SlotTime {
  id: string;
  code: string;
  version: number;
  status: string;
  fulfillment: string;
  reservationEndsAt: Date;
  items: {
    id: string;
    productName: string;
    unitPriceCents: number;
    quantity: number;
    message: string | null;
    /** The current photo of the product. The name and the price are those of the purchase. */
    photoUrl: string | null;
  }[];
  itemsTotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  recipient: { name: string; phone: string | null };
  buyer: { name: string; phone: string; email: string };
  /** `null` in a pickup. */
  address: Address | null;
  /** From the newest change. `actorName` is `null` when it was the system. */
  history: { status: string; at: Date; actorName: string | null }[];
}

interface Address {
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
}

type Order = NonNullable<Awaited<ReturnType<OrderPanelRepository['find']>>>;

export interface ReadData {
  order: Order;
  time: SlotTime;
  history: Awaited<ReturnType<OrderPanelRepository['listHistory']>>;
  photoUrls: Map<string, string>;
  names: Map<string, string>;
}

export function toOrderDetails({ order, time, history, ...found }: ReadData): OrderDetails {
  return {
    id: order.id,
    code: order.code,
    version: order.version,
    status: order.status,
    ...time,
    fulfillment: order.fulfillmentType,
    reservationEndsAt: order.reservationEndsAt,
    items: order.items.map(({ productId, ...item }) => ({
      ...item,
      photoUrl: found.photoUrls.get(productId) ?? null,
    })),
    itemsTotalCents: order.itemsTotalCents,
    deliveryFeeCents: order.deliveryFeeCents,
    totalCents: order.totalCents,
    recipient: { name: order.recipientName, phone: order.recipientPhone },
    buyer: { name: order.buyerName, phone: order.buyerPhone, email: order.buyerEmail },
    address: toAddress(order),
    history: history.map(({ toStatus, createdAt, actorUserId }) => ({
      status: toStatus,
      at: createdAt,
      actorName: actorUserId ? found.names.get(actorUserId)! : null,
    })),
  };
}

/** `orders_fulfillment_ck` keeps an address in a delivery, and none in a pickup. */
function toAddress(order: Order): Address | null {
  if (order.fulfillmentType === 'pickup') return null;
  return {
    // The database keeps it as a number, which loses the zeros that start it.
    cep: String(order.deliveryCep).padStart(8, '0'),
    street: order.deliveryStreet!,
    number: order.deliveryNumber!,
    complement: order.deliveryComplement,
    neighborhood: order.deliveryNeighborhood!,
    city: order.deliveryCity!,
  };
}
