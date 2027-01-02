/** The order routes of the fake api, as in the designs of `checkout-e-reserva` and `pedidos-do-dia`. */
import type { IncomingHttpHeaders } from 'node:http';
import type { DayOrder, Slot } from '../src/app/painel/pedidos/day-orders';
import type { Order } from '../src/app/painel/pedidos/order';
import type { Tracking } from '../src/app/pedido/[token]/read-tracking';
import type { OrderStatus } from '../src/lib/order-types';

export const ORDER_TOKEN = 'token-of-the-order_43';

/** What `GET /order-links/{token}/payment` answers. The reservation ends at 13:32 of the store. */
export const PAYMENT = {
  code: '1042',
  status: 'pending_payment' as OrderStatus,
  isSimulated: true,
  totalCents: 32600,
  buyerEmail: 'ra•••@exemplo.com',
  paymentEndsAt: '2027-05-06T16:27:00.000Z' as string | null,
  reservationEndsAt: '2027-05-06T16:32:00.000Z',
  serverNow: '2027-05-06T16:12:00.000Z',
  store: {
    id: 'store-casa-jacinta',
    slug: 'casa-jacinta',
    name: 'Casa Jacinta',
    timezone: 'America/Sao_Paulo',
  },
};

/** A time zone whose date is never the one of UTC now, and that date. */
export function awayFromUtc(): { timezone: string; today: string } {
  const timezone = new Date().getUTCHours() < 11 ? 'Pacific/Pago_Pago' : 'Pacific/Kiritimati';
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  return { timezone, today };
}

/** What `GET /order-links/{token}` answers: the order of the design, a delivery being made. */
export const TRACKING: Tracking = {
  code: '1042',
  status: 'in_preparation',
  fulfillment: 'delivery',
  date: '2027-05-07',
  startsAt: '10:00',
  endsAt: '12:00',
  items: [
    {
      id: 'item-1',
      productName: 'Buquê de astromélias',
      quantity: 1,
      hasMessage: true,
      photoUrl: null,
    },
    {
      id: 'item-2',
      productName: 'Zínias do campo',
      quantity: 1,
      hasMessage: false,
      photoUrl: null,
    },
  ],
  itemsTotalCents: 30800,
  deliveryFeeCents: 1800,
  totalCents: 32600,
  recipientName: 'Célia Nogueira',
  isBuyerRecipient: false,
  neighborhood: 'Batel',
  history: [
    { status: 'in_preparation', at: '2027-05-07T12:50:00.000Z' },
    { status: 'confirmed', at: '2027-05-06T16:15:00.000Z' },
  ],
  store: {
    slug: 'casa-jacinta',
    name: 'Casa Jacinta',
    timezone: 'America/Sao_Paulo',
    phone: '41900000210',
    pickupAddress: null,
    logoUrl: null,
    brandColor: 'rose',
  },
};

export function answerTracking(trackings: Map<string, Tracking>, route: string) {
  const token = /^GET \/api\/v1\/order-links\/([^/]+)$/.exec(route)?.[1];
  const tracking = trackings.get(token ?? '');
  return tracking
    ? { status: 200, body: tracking }
    : { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
}

export function answerPayment(payments: Map<string, typeof PAYMENT>, route: string) {
  const token = /^GET \/api\/v1\/order-links\/([^/]+)\/payment$/.exec(route)?.[1];
  const payment = payments.get(token ?? '');
  return payment
    ? { status: 200, body: payment }
    : { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
}

/** Confirms the order, as the simulation does. An expired one is refused. */
export function simulatePayment(payments: Map<string, typeof PAYMENT>, route: string) {
  const token = /^POST \/api\/v1\/order-links\/([^/]+)\/simulated-payment$/.exec(route)?.[1];
  const payment = payments.get(token ?? '');
  if (!payment) return { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
  if (payment.status === 'expired') {
    return { status: 409, body: { code: 'ORDER_EXPIRED', message: 'Order expired' } };
  }
  const confirmed = { ...payment, status: 'confirmed' as const };
  payments.set(token!, confirmed);
  return { status: 200, body: confirmed };
}

const UUID_V4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

/** Every key goes always, with `null` when empty. */
const BODY_KEYS = ['items', 'slot', 'fulfillment', 'seenFeeCents', 'buyer', 'recipient', 'address'];

const NESTED_KEYS: [string, string[]][] = [
  ['slot', ['windowId', 'date']],
  ['buyer', ['name', 'email', 'phone']],
  ['recipient', ['name', 'phone']],
  ['address', ['cep', 'street', 'number', 'complement', 'neighborhood', 'city']],
];

const lacks = (value: object, keys: string[]) => keys.some((key) => !(key in value));

function isWholeBody(body: Record<string, object | null> & { items?: object[] }): boolean {
  if (lacks(body, BODY_KEYS)) return false;
  const itemKeys = ['productId', 'quantity', 'message', 'seenPriceCents'];
  if (body.items!.some((item) => lacks(item, itemKeys))) return false;
  return NESTED_KEYS.every(([name, keys]) => !body[name] || !lacks(body[name], keys));
}

export function placeOrder(slug: string, headers: IncomingHttpHeaders, body: string) {
  if (!UUID_V4.test(String(headers['idempotency-key']))) {
    return { status: 400, body: { code: 'BAD_REQUEST', message: 'No purchase key' } };
  }
  if (!isWholeBody(JSON.parse(body) as never)) {
    return { status: 422, body: { code: 'VALIDATION_FAILED', fields: [] } };
  }
  return { status: 201, body: { paymentUrl: `/loja/${slug}/pagamento/${ORDER_TOKEN}` } };
}

export function listDayOrders(days: Map<string, DayOrder[]>, route: string) {
  const url = new URL(route.split(' ')[1]!, 'http://localhost');
  const all = days.get(url.pathname.split('/').at(-1)!) ?? [];
  const page = Number(url.searchParams.get('page') ?? 1);
  const pageSize = Math.min(Number(url.searchParams.get('pageSize') ?? 20), 100);
  const items = all.slice((page - 1) * pageSize, page * pageSize);
  return { status: 200, body: { items, page, pageSize, totalItems: all.length } };
}

const slot = (startsAt: string, endsAt: string, capacity: number, reserved: number): Slot => ({
  id: `window-${startsAt}`,
  startsAt,
  endsAt,
  capacity,
  reserved,
});

const AT_8 = slot('08:00', '10:00', 6, 6);
const AT_10 = slot('10:00', '12:00', 10, 7);
const AT_14 = slot('14:00', '16:00', 8, 3);
const AT_16 = slot('16:00', '18:00', 4, 3);

const ASTROMELIAS = 'Buquê de astromélias';

/** A product of an order, with its quantity and whether it has a card. */
type FakeItem = [productName: string, quantity: number, hasMessage?: boolean];

/** Who receives it. Without a neighborhood, who picks it up. */
type FakeRecipient = [name: string, neighborhood?: string];

interface FakeDayOrder {
  code: string;
  status: OrderStatus;
  slot: Slot;
  recipient: FakeRecipient;
  items: FakeItem[];
}

export function dayOrder({ code, status, slot, recipient, items }: FakeDayOrder): DayOrder {
  const [recipientName, neighborhood] = recipient;
  return {
    id: `order-${code}`,
    code,
    version: 1,
    status,
    units: items.reduce((total, [, quantity]) => total + quantity, 0),
    fulfillment: neighborhood ? 'delivery' : 'pickup',
    recipientName,
    neighborhood: neighborhood ?? null,
    // 9h55 in the store.
    reservationEndsAt: '2027-05-06T12:55:00.000Z',
    items: items.map(([productName, quantity, hasMessage = false]) => ({
      productId: productName,
      productName,
      quantity,
      hasMessage,
    })),
    slot,
  };
}

type DesignRow = [string, OrderStatus, Slot, FakeRecipient, FakeItem[]];

const DESIGN_ROWS: DesignRow[] = [
  ['1031', 'out_for_delivery', AT_8, ['Helena Prado', 'Batel'], [[ASTROMELIAS, 1, true]]],
  ['1033', 'ready', AT_8, ['Marcos Tanaka'], [['Zínias do campo', 2]]],
  ['1034', 'completed', AT_8, ['Dora Lima', 'Água Verde'], [['Lavandas no vaso', 1]]],
  ['1036', 'in_preparation', AT_8, ['Paulo Reis', 'Centro'], [[ASTROMELIAS, 2, true]]],
  ['1037', 'confirmed', AT_10, ['Renata Alves', 'Batel'], [['Cravos rosa', 3]]],
  ['1038', 'confirmed', AT_16, ['Sônia Ramos', 'Água Verde'], [['Cravos rosa', 3]]],
  ['1039', 'confirmed', AT_10, ['Igor Mattos'], [['Tulipas', 1]]],
  ['1040', 'confirmed', AT_14, ['Beatriz Souza', 'Centro'], [['Anêmonas', 2, true]]],
  ['1041', 'confirmed', AT_14, ['Caio Freitas'], [['Lavandas no vaso', 1]]],
  [
    '1042',
    'confirmed',
    AT_10,
    ['Célia Nogueira', 'Batel'],
    [
      [ASTROMELIAS, 1, true],
      ['Zínias do campo', 1],
    ],
  ],
  ['1043', 'pending_payment', AT_10, ['Lia Campos'], [['Anêmonas', 1, true]]],
];

/** The day of the capture of the design. */
export const designDay = (): DayOrder[] =>
  DESIGN_ROWS.map(([code, status, slot, recipient, items]) =>
    dayOrder({ code, status, slot, recipient, items }),
  );

export function readOrder(orders: Map<string, Order>, route: string) {
  const order = orders.get(route.split('/').at(-1)!);
  return order
    ? { status: 200, body: order }
    : { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };
}

const CARD_MESSAGE = 'Mãe, que seu domingo seja tão bonito quanto você. Com amor, Rafa';

/** The order of the capture of the design. */
export const designOrder = (): Order => ({
  id: 'order-1042',
  code: '1042',
  version: 2,
  status: 'confirmed',
  date: '2027-05-07',
  startsAt: '10:00',
  endsAt: '12:00',
  fulfillment: 'delivery',
  // 20 minutes after the order was made.
  reservationEndsAt: '2027-05-06T16:32:00.000Z',
  items: [
    {
      id: 'item-1',
      productName: ASTROMELIAS,
      unitPriceCents: 18900,
      quantity: 1,
      message: CARD_MESSAGE,
      photoUrl: null,
    },
    {
      id: 'item-2',
      productName: 'Zínias do campo',
      unitPriceCents: 11900,
      quantity: 1,
      message: null,
      photoUrl: null,
    },
  ],
  itemsTotalCents: 30800,
  deliveryFeeCents: 1800,
  totalCents: 32600,
  recipient: { name: 'Célia Nogueira', phone: null },
  buyer: { name: 'Rafael Nogueira', phone: '41900000142', email: 'rafael@exemplo.com' },
  address: {
    cep: '80420000',
    street: 'Rua Fictícia',
    number: '85',
    complement: 'ap. 32',
    neighborhood: 'Batel',
    city: 'Curitiba',
  },
  history: [
    { status: 'confirmed', at: '2027-05-06T16:15:00.000Z', actorName: null },
    { status: 'pending_payment', at: '2027-05-06T16:12:00.000Z', actorName: null },
  ],
});

/** Takes the order one step further, as the api does. It does not check the paths of the api. */
export function advanceOrder(
  orders: Map<string, Order>,
  days: Map<string, DayOrder[]>,
  route: string,
  body: string,
) {
  const id = route.split('/').at(-2)!;
  const order = orders.get(id) ?? [...days.values()].flat().find((one) => one.id === id);
  if (!order) return { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

  const sent = JSON.parse(body) as { version: number; status: OrderStatus };
  // The list and the order of the fake are apart, so only one of them knows the latest version.
  if (sent.version < order.version) {
    return { status: 409, body: { code: 'ORDER_CHANGED', message: 'Order changed' } };
  }
  order.status = sent.status;
  order.version += 1;
  if ('history' in order) {
    const at = new Date().toISOString();
    order.history.unshift({ status: sent.status, at, actorName: 'Marina Lopes' });
  }
  return { status: 200, body: order };
}
