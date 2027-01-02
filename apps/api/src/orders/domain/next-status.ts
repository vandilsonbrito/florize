export const ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
  'expired',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type Fulfillment = 'delivery' | 'pickup';

type Steps = Partial<Record<OrderStatus, OrderStatus>>;

// The paths of RN-17 that a person takes in the panel.
const PREPARATION: Steps = { confirmed: 'in_preparation', in_preparation: 'ready' };

const STEPS: Record<Fulfillment, Steps> = {
  delivery: { ...PREPARATION, ready: 'out_for_delivery', out_for_delivery: 'completed' },
  pickup: { ...PREPARATION, ready: 'completed' },
};

/** The only status that a person may give to an order now, or `null` if there is none. */
export const getNextStatus = (status: OrderStatus, fulfillment: Fulfillment): OrderStatus | null =>
  STEPS[fulfillment][status] ?? null;
