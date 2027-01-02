import type { OrderEmail } from '../orders/index.js';
import { inOneLine } from './in-one-line.js';

const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// The date is already the one of the store, so no time zone may move it.
const LONG_DATE = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "08:00" is "8h", and "08:30" is "8h30". */
function writeTime(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)}h${minutes === '00' ? '' : minutes}`;
}

/** Such as "sexta, 7 de maio, entre 10h e 12h". */
function writeSchedule({ date, startsAt, endsAt }: OrderEmail): string {
  const day = LONG_DATE.format(new Date(`${date}T00:00:00Z`)).replace('-feira', '');
  return `${day}, entre ${writeTime(startsAt)} e ${writeTime(endsAt)}`;
}

function writeReceiving(order: OrderEmail): string {
  if (order.fulfillment === 'delivery') return `Entrega: ${writeSchedule(order)}`;
  const pickup = `Retirada: ${writeSchedule(order)}`;
  // A store out of the air may have removed its address.
  return order.pickupAddress ? `${pickup}\n${inOneLine(order.pickupAddress)}` : pickup;
}

const writeLink = (link: string) => `Para acompanhar o pedido, abra este link:
${link}
`;

export function writeConfirmedEmail(order: OrderEmail, link: string) {
  const store = inOneLine(order.storeName);
  const items = order.items
    .map(({ quantity, productName }) => `${quantity} × ${inOneLine(productName)}`)
    .join('\n');
  return {
    subject: `Pedido ${order.code} confirmado na ${store}`,
    text: `Seu pedido ${order.code} na ${store} está confirmado.

${items}

${writeReceiving(order)}
Total pago: ${REAIS.format(order.totalCents / 100)}

${writeLink(link)}`,
  };
}

export function writeDispatchedEmail(order: OrderEmail, link: string) {
  return {
    subject: `Seu pedido ${order.code} saiu para entrega`,
    text: `O pedido ${order.code}, da ${inOneLine(order.storeName)}, saiu para entrega.

Horário combinado: ${writeSchedule(order)}

${writeLink(link)}`,
  };
}
