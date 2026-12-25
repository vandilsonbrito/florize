import {
  buildOrderTimeline,
  type OrderTimelineInput,
} from '../../../components/timeline/build-order-timeline';
import { ORDER_STEP_ICONS } from '../../../components/timeline/order-step-icons';
import { Timeline } from '../../../components/timeline/timeline';

const DELIVERY: OrderTimelineInput = {
  status: 'in_preparation',
  fulfillment: 'delivery',
  details: { confirmed: 'qui., 6 de maio, 13h15', in_preparation: 'hoje, 9h50' },
};

const PICKUP: OrderTimelineInput = {
  status: 'ready',
  fulfillment: 'pickup',
  details: { ...DELIVERY.details, ready: 'hoje, 10h30' },
};

const buildSteps = (order: OrderTimelineInput) =>
  buildOrderTimeline(order).map((step) => ({ ...step, icon: ORDER_STEP_ICONS[step.label] }));

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  // The capture leaves out the last step, "Entregue".
  return <Timeline steps={buildSteps(DELIVERY).slice(0, 4)} />;
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <h3>Entrega</h3>
      <Timeline steps={buildSteps(DELIVERY)} />
      <h3>Retirada</h3>
      <Timeline steps={buildSteps(PICKUP)} />
    </>
  );
}
