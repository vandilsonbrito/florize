import type { FulfillmentType, OrderStatus } from '../../lib/order-types';

export interface OrderStep {
  next: OrderStatus;
  label: string;
}

const START: OrderStep = { next: 'in_preparation', label: 'Iniciar preparo' };
const FINISH: OrderStep = { next: 'ready', label: 'Marcar pronto' };
const SEND: OrderStep = { next: 'out_for_delivery', label: 'Marcar saída' };
const COMPLETE: OrderStep = { next: 'completed', label: 'Concluir' };

const STEPS: Record<FulfillmentType, Partial<Record<OrderStatus, OrderStep>>> = {
  delivery: {
    confirmed: START,
    in_preparation: FINISH,
    ready: SEND,
    out_for_delivery: COMPLETE,
  },
  pickup: {
    confirmed: START,
    in_preparation: FINISH,
    ready: COMPLETE,
  },
};

/** The only step that the team can take now, or `null` when there is none. */
export function getNextOrderStep(
  status: OrderStatus,
  fulfillment: FulfillmentType,
): OrderStep | null {
  return STEPS[fulfillment][status] ?? null;
}
