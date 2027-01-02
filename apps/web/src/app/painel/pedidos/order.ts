import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';

/** One change of the order. */
export interface OrderChange {
  status: OrderStatus;
  at: string;
  /** `null` when it was the system. */
  actorName: string | null;
}

export interface OrderItem {
  id: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  message: string | null;
  photoUrl: string | null;
}

interface Address {
  cep: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
}

/** What `GET /store/orders/{id}` answers. */
export interface Order {
  id: string;
  code: string;
  version: number;
  status: OrderStatus;
  date: string;
  startsAt: string;
  endsAt: string;
  fulfillment: FulfillmentType;
  reservationEndsAt: string;
  items: OrderItem[];
  itemsTotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  recipient: { name: string; phone: string | null };
  buyer: { name: string; phone: string; email: string };
  /** `null` for a pickup. */
  address: Address | null;
  /** From the newest change. */
  history: OrderChange[];
}

export const getOrderPath = (id: string): string =>
  `/api/v1/store/orders/${encodeURIComponent(id)}`;
