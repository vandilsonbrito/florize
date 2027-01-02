import type { Tracking } from '../../../../../pedido/[token]/read-tracking';
import { formatLongDate, formatTime } from '../../../../../../lib/date-texts';
import { getFirstName } from '../../../../../../lib/first-name';

type Order = Pick<
  Tracking,
  'fulfillment' | 'date' | 'startsAt' | 'endsAt' | 'recipientName' | 'isBuyerRecipient'
>;

/** "na sexta, 7 de maio", but "no sábado" and "no domingo". */
function describeDay(date: string, today: string): string {
  if (date === today) return 'hoje';

  const long = formatLongDate(date);
  return `${/^(sábado|domingo)/.test(long) ? 'no' : 'na'} ${long}`;
}

/** `today` is the date in the time zone of the store. */
export function describeConfirmed(order: Order, today: string) {
  const { fulfillment, date, startsAt, endsAt } = order;
  const title = order.isBuyerRecipient
    ? 'Suas flores estão garantidas.'
    : `As flores de ${getFirstName(order.recipientName)} estão garantidas.`;
  const how = fulfillment === 'pickup' ? 'Retire' : 'Entregamos';
  const time = `entre ${formatTime(startsAt)} e ${formatTime(endsAt)}`;

  return { title, sentence: `${how} ${describeDay(date, today)}, ${time}.` };
}
