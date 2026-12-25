import type { FulfillmentType, OrderStatus } from '../../lib/order-types';
import type { TimelineStep } from './timeline';

type StepId = Exclude<OrderStatus, 'pending_payment' | 'expired' | 'cancelled'>;

export type OrderStepLabel =
  | 'Pagamento confirmado'
  | 'Em preparo'
  | 'Pronto'
  | 'Pronto para retirar'
  | 'Saiu para entrega'
  | 'Entregue'
  | 'Retirado';

const STEPS: Record<FulfillmentType, { id: StepId; label: OrderStepLabel }[]> = {
  delivery: [
    { id: 'confirmed', label: 'Pagamento confirmado' },
    { id: 'in_preparation', label: 'Em preparo' },
    { id: 'ready', label: 'Pronto' },
    { id: 'out_for_delivery', label: 'Saiu para entrega' },
    { id: 'completed', label: 'Entregue' },
  ],
  pickup: [
    { id: 'confirmed', label: 'Pagamento confirmado' },
    { id: 'in_preparation', label: 'Em preparo' },
    { id: 'ready', label: 'Pronto para retirar' },
    { id: 'completed', label: 'Retirado' },
  ],
};

export interface OrderTimelineInput {
  status: StepId;
  fulfillment: FulfillmentType;
  /** When each step happened, as in "hoje, 9h50". */
  details: Partial<Record<OrderStatus, string>>;
}

/** A step of the timeline before it gets its icon, which is in `ORDER_STEP_ICONS`. */
export type OrderTimelineStep = Omit<TimelineStep, 'icon'> & { label: OrderStepLabel };

export function buildOrderTimeline({
  status,
  fulfillment,
  details,
}: OrderTimelineInput): OrderTimelineStep[] {
  const steps = STEPS[fulfillment];
  const current = steps.findIndex(({ id }) => id === status);

  return steps.map(({ id, label }, index) => ({
    id,
    label,
    detail: index <= current ? details[id] : undefined,
    state: getState(index, current),
  }));
}

function getState(index: number, current: number): TimelineStep['state'] {
  if (index === current) return 'current';
  return index < current ? 'done' : 'upcoming';
}
