/** The order routes of the fake api, as in `checkout-e-reserva/design.md`. */
import type { IncomingHttpHeaders } from 'node:http';

export const ORDER_TOKEN = 'token-of-the-order_43';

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
