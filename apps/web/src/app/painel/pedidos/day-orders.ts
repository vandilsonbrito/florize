import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';

export interface Slot {
  id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  /** The orders waiting for payment count too. */
  reserved: number;
}

/** One item of `GET /store/orders/days/{date}`. */
export interface DayOrder {
  id: string;
  code: string;
  version: number;
  status: OrderStatus;
  units: number;
  fulfillment: FulfillmentType;
  recipientName: string;
  /** `null` for a pickup. */
  neighborhood: string | null;
  reservationEndsAt: string;
  items: { productId: string; productName: string; quantity: number; hasMessage: boolean }[];
  slot: Slot;
}

export const getDayOrdersPath = (date: string): string => `/api/v1/store/orders/days/${date}`;

/** What the team has to do comes first, and what waits for payment after it. */
const STATUS_ORDER: OrderStatus[] = [
  'confirmed',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'pending_payment',
  'completed',
  'cancelled',
  'expired',
];

const FILTERS = [
  {
    id: 'all',
    label: 'Todos',
    statuses: STATUS_ORDER.filter((status) => status !== 'cancelled' && status !== 'expired'),
  },
  { id: 'awaiting', label: 'Aguardando pagamento', statuses: ['pending_payment'] },
  { id: 'toPrepare', label: 'Para preparar', statuses: ['confirmed'] },
  { id: 'inPreparation', label: 'Em preparo', statuses: ['in_preparation'] },
  { id: 'ready', label: 'Prontos', statuses: ['ready'] },
  { id: 'outForDelivery', label: 'Em entrega', statuses: ['out_for_delivery'] },
  { id: 'completed', label: 'Concluídos', statuses: ['completed'] },
  { id: 'cancelled', label: 'Cancelados', statuses: ['cancelled', 'expired'] },
] as const satisfies { id: string; label: string; statuses: readonly OrderStatus[] }[];

export type FilterId = (typeof FILTERS)[number]['id'];

export function filterOrders(orders: DayOrder[], filterId: FilterId): DayOrder[] {
  const { statuses } = FILTERS.find(({ id }) => id === filterId)!;
  return orders.filter(({ status }) => (statuses as readonly OrderStatus[]).includes(status));
}

export const countByFilter = (orders: DayOrder[]) =>
  FILTERS.map(({ id, label }) => ({ id, label, count: filterOrders(orders, id).length }));

const compareOrders = (one: DayOrder, other: DayOrder) =>
  STATUS_ORDER.indexOf(one.status) - STATUS_ORDER.indexOf(other.status) ||
  Number(one.code) - Number(other.code);

export interface SlotGroup {
  slot: Slot;
  isFull: boolean;
  orders: DayOrder[];
}

export function groupBySlot(orders: DayOrder[]): SlotGroup[] {
  const groups = new Map<string, SlotGroup>();
  for (const order of [...orders].sort(compareOrders)) {
    const { slot } = order;
    const group = groups.get(slot.id) ?? {
      slot,
      isFull: slot.reserved >= slot.capacity,
      orders: [],
    };
    group.orders.push(order);
    groups.set(slot.id, group);
  }
  return [...groups.values()].sort((one, other) =>
    one.slot.startsAt.localeCompare(other.slot.startsAt),
  );
}

/** Only what is still to be assembled. Equal quantities follow the orders on the screen. */
export function summarizeToPrepare(orders: DayOrder[]) {
  const quantities = new Map<string, number>();
  const items = groupBySlot(orders)
    .flatMap((group) => group.orders)
    .filter(({ status }) => status === 'confirmed' || status === 'in_preparation')
    .flatMap((order) => order.items);
  for (const { productName, quantity } of items) {
    quantities.set(productName, (quantities.get(productName) ?? 0) + quantity);
  }

  const products = [...quantities]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((one, other) => other.quantity - one.quantity);
  return { total: products.reduce((total, { quantity }) => total + quantity, 0), products };
}
