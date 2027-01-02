import {
  getNextOrderStep,
  type OrderStep,
} from '../../../components/order-card/get-next-order-step';
import { formatClock } from '../../../lib/date-texts';
import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';

/** What `409 ORDER_CHANGED` says about the change that came first. */
export interface OtherChange {
  version: number;
  status: OrderStatus;
  /** `null` when it was the system. */
  actorName: string | null;
  changedAt: string;
}

// The page of an order has room for longer words than a row of the list.
const ON_THE_ORDER: Partial<Record<OrderStatus, string>> = {
  ready: 'Marcar como pronto',
  out_for_delivery: 'Marcar saída para entrega',
  completed: 'Concluir pedido',
};

export function getAdvanceStep(
  status: OrderStatus,
  fulfillment: FulfillmentType,
  place: 'list' | 'order',
): OrderStep | null {
  const step = getNextOrderStep(status, fulfillment);
  if (!step) return null;
  if (place === 'order') return { ...step, label: ON_THE_ORDER[step.next] ?? step.label };
  // Only a pickup goes from ready to completed, and that is when it is handed over.
  const isHandOver = status === 'ready' && step.next === 'completed';
  return isHandOver ? { ...step, label: 'Entregar' } : step;
}

const BY_A_PERSON: Partial<Record<OrderStatus, string>> = {
  in_preparation: 'iniciou este preparo',
  ready: 'marcou este pedido como pronto',
  out_for_delivery: 'marcou a saída deste pedido',
  completed: 'concluiu este pedido',
  cancelled: 'cancelou este pedido',
};

const BY_THE_SYSTEM: Partial<Record<OrderStatus, string>> = {
  confirmed: 'O pagamento deste pedido já foi confirmado',
  expired: 'A reserva deste pedido já expirou',
  cancelled: 'Este pedido já foi cancelado',
};

export const getFirstName = (name: string): string => name.split(' ')[0]!;

/** As in "Júlio já iniciou este preparo às 9h50". */
export function describeOtherChange(change: OtherChange, timezone: string): string {
  const { status, actorName, changedAt } = change;
  const did = actorName ? BY_A_PERSON[status] : BY_THE_SYSTEM[status];
  const what = actorName && did ? `${getFirstName(actorName)} já ${did}` : did;
  return `${what ?? 'Este pedido já mudou'} às ${formatClock(changedAt, timezone)}`;
}
