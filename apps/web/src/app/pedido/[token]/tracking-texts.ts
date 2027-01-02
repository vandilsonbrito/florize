import type { OrderTimelineInput } from '../../../components/timeline/build-order-timeline';
import { formatLongDate, formatTime } from '../../../lib/date-texts';
import type { FulfillmentType } from '../../../lib/order-types';

/** The statuses that the page of an order shows: those of a paid order that goes on. */
export type TrackedStatus = OrderTimelineInput['status'];

export interface TrackedOrder {
  status: TrackedStatus;
  fulfillment: FulfillmentType;
  date: string;
  startsAt: string;
  endsAt: string;
  storeName: string;
}

const TITLES: Record<TrackedStatus, Record<FulfillmentType, string>> = {
  confirmed: { delivery: 'Seu pedido está confirmado', pickup: 'Seu pedido está confirmado' },
  in_preparation: {
    delivery: 'Estamos montando seus arranjos',
    pickup: 'Estamos montando seus arranjos',
  },
  ready: {
    delivery: 'Seus arranjos estão prontos',
    pickup: 'Seus arranjos estão prontos para retirar',
  },
  out_for_delivery: {
    delivery: 'Suas flores saíram para entrega',
    // A pickup never leaves for delivery.
    pickup: 'Suas flores saíram para entrega',
  },
  completed: { delivery: 'Seu pedido foi entregue', pickup: 'Seu pedido foi retirado' },
};

/** How a delivery that is not done yet gets there. */
const DELIVERY: Record<Exclude<TrackedStatus, 'completed'>, string> = {
  confirmed: 'A entrega chega',
  in_preparation: 'A entrega sai para chegar',
  ready: 'A entrega sai para chegar',
  out_for_delivery: 'A entrega chega',
};

/** `today` is the date in the time zone of the store, as "2027-05-07". */
export function describeStatus(order: TrackedOrder, today: string) {
  const { status, fulfillment } = order;
  const title = TITLES[status][fulfillment];
  const sentence = describeWhen(order, today);
  // The sentence of an order that is done thanks, and says no day.
  const agreed = status === 'completed' ? describeAgreed(order, today) : null;
  return { title, sentence, agreed };
}

const describeAgreed = (order: TrackedOrder, today: string): string =>
  `${order.fulfillment === 'pickup' ? 'Retirada' : 'Entrega'} de ${describeTime(order, today)}.`;

function describeTime({ date, startsAt, endsAt }: TrackedOrder, today: string): string {
  const day = date === today ? 'hoje' : formatLongDate(date);
  return `${day}, entre ${formatTime(startsAt)} e ${formatTime(endsAt)}`;
}

function describeWhen(order: TrackedOrder, today: string): string {
  const { status, fulfillment, storeName } = order;
  if (status === 'completed') return `Obrigado por comprar na ${storeName}.`;

  const how = fulfillment === 'pickup' ? 'Retire' : DELIVERY[status];
  return `${how} ${describeTime(order, today)}.`;
}

export const CHANGE_NOTICE = 'Algo mudou? Fale com a loja antes de sair para entrega.';

export const showsChangeNotice = (status: TrackedStatus, fulfillment: FulfillmentType): boolean =>
  fulfillment === 'delivery' && status !== 'out_for_delivery' && status !== 'completed';

/** What the conversation with the store opens with. Only the number: it goes in an address. */
export const talkMessage = (code: string): string => `Olá! Quero falar sobre o pedido ${code}.`;
