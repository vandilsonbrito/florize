import { Timeline } from '../../../../components/timeline/timeline';
import {
  buildOrderTimeline,
  type OrderTimelineInput,
} from '../../../../components/timeline/build-order-timeline';
import { ORDER_STEP_ICONS } from '../../../../components/timeline/order-step-icons';
import { formatRecentMoment } from '../../../../lib/date-texts';
import { getFirstName } from '../../../../lib/first-name';
import type { Order, OrderChange } from '../order';

const UNPAID_OR_STOPPED = ['pending_payment', 'expired', 'cancelled'];

/** How far the order got, and what comes next. Shown when someone else moved it. */
export function OrderProgress({ order, timezone }: { order: Order; timezone: string }) {
  if (UNPAID_OR_STOPPED.includes(order.status)) return null;

  const details = Object.fromEntries(
    order.history.map((change) => [change.status, describeStep(change, timezone)]),
  );
  const steps = buildOrderTimeline({
    status: order.status as OrderTimelineInput['status'],
    fulfillment: order.fulfillment,
    details,
  });
  const current = steps.findIndex(({ state }) => state === 'current');

  return (
    <Timeline
      steps={steps.slice(0, current + 2).map((step) => ({
        ...step,
        // The design calls the first step by the status of the order.
        label: step.label === 'Pagamento confirmado' ? 'Confirmado' : step.label,
        icon: ORDER_STEP_ICONS[step.label],
      }))}
    />
  );
}

function describeStep({ at, actorName }: OrderChange, timezone: string): string {
  const moment = formatRecentMoment(at, timezone);
  return actorName ? `${moment}, por ${getFirstName(actorName)}` : moment;
}
