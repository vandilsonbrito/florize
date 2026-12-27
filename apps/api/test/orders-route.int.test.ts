import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATE, NOTHING, NOW, OrdersApi } from './orders-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const PERSONAL = [
  'Rafael',
  'Célia',
  'rafael@exemplo.com',
  '41900000142',
  'Rua Fictícia',
  '80420000',
  'Parabéns',
];

describe('POST /stores/{slug}/orders', () => {
  let shop: OrdersApi;

  beforeAll(async () => {
    shop = await OrdersApi.start();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const urlOf = ({ body }: { body: unknown }) => (body as { paymentUrl: string }).paymentUrl;
  const unpublish = () => shop.query('UPDATE tenants SET is_published = false');

  it('CHEC-28 answers 201 with the page of payment and nothing else', async () => {
    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(201);
    const page = /^http:\/\/localhost:3000\/loja\/loja-a\/pagamento\/[\w-]{43}$/;
    expect(answer.body).toEqual({ paymentUrl: expect.stringMatching(page) });
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-29 answers a repeated purchase with the same order, and takes no more places', async () => {
    const key = randomUUID();
    const first = await shop.buy(shop.purchase(), { key });

    const second = await shop.buy(shop.purchase(), { key: key.toUpperCase() });

    expect(second.status, second.text).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await shop.kept()).toMatchObject({ orders: 1, tasks: 1, reserved: 2 });
  });

  it.each([
    ['CHEC-30 two equal purchases at once make one order', 10],
    ['CHEC-31 a double click on the last places gives the order to both', 2],
  ])('%s', async (_, capacity) => {
    await shop.setCapacity(capacity);
    const key = randomUUID();
    const send = () => shop.buy(shop.purchase(), { key });

    const [first, second] = await shop.together([send, send]);

    expect([first!.status, second!.status], second!.text).toEqual([201, 201]);
    expect(second!.body).toEqual(first!.body);
    expect(await shop.kept()).toMatchObject({ orders: 1, items: 1, lastCode: 1001, reserved: 2 });
  });

  it('CHEC-32 refuses a used key with other data, and keeps the order', async () => {
    const key = randomUUID();
    await shop.buy(shop.purchase(), { key });
    const before = await shop.query('SELECT * FROM orders');

    const answer = await shop.buy(shop.purchase({ recipient: null }), { key });

    expect(answer.status, answer.text).toBe(422);
    expect(answer.body).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
    expect(await shop.query('SELECT * FROM orders')).toEqual(before);
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it.each([
    ['no key', {}],
    ['a key that is not a UUID', { 'Idempotency-Key': 'abc' }],
  ])('CHEC-33 answers 400 to a purchase with %s', async (_, headers) => {
    const body = shop.purchase();

    const answer = await shop.api.send('POST', '/stores/loja-a/orders', { body, headers });

    expect(answer.status, answer.text).toBe(400);
    expect(answer.body).toMatchObject({ code: 'IDEMPOTENCY_KEY_REQUIRED' });
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it('CHEC-35 keeps the same key of two stores apart', async () => {
    const windowId = await shop.addWindow(shop.stores.b);
    const productId = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    const ofB = shop.purchase({
      items: [shop.line({ productId })],
      slot: { windowId, date: DATE },
    });
    const key = randomUUID();

    const first = await shop.buy(shop.purchase(), { key });
    const second = await shop.buy(ofB, { key, slug: 'loja-b' });

    expect([first.status, second.status], second.text).toEqual([201, 201]);
    expect(urlOf(second).split('/').at(-1)).not.toBe(urlOf(first).split('/').at(-1));
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
    expect(await shop.kept(shop.stores.b)).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-69 answers 404 to the product or the time of another store', async () => {
    const productId = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    const windowId = await shop.addWindow(shop.stores.b);

    for (const purchase of [
      shop.purchase({ items: [shop.line({ productId })] }),
      shop.purchase({ slot: { windowId, date: DATE } }),
    ]) {
      const answer = await shop.buy(purchase);
      expect(answer.status, answer.text).toBe(404);
      expect(answer.body).toEqual(NOT_FOUND);
    }
    expect(await shop.kept()).toEqual(NOTHING);
    expect(await shop.kept(shop.stores.b)).toEqual(NOTHING);
  });

  it.each(['nenhuma', 'LOJA_A', 'loja-a%00'])(
    'CHEC-71 answers 404 to a purchase of the store %s',
    async (slug) => {
      const answer = await shop.buy(shop.purchase(), { slug });

      expect(answer.status, answer.text).toBe(404);
      expect(answer.body).toEqual(NOT_FOUND);
    },
  );

  it('CHEC-71 answers 404 to a new purchase of a store that is not published', async () => {
    await unpublish();

    const answer = await shop.buy();

    expect(answer.status, answer.text).toBe(404);
    expect(answer.body).toEqual(NOT_FOUND);
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it('CHEC-115 still answers the repetition after the store leaves the air', async () => {
    const key = randomUUID();
    const first = await shop.buy(shop.purchase(), { key });
    await unpublish();

    const second = await shop.buy(shop.purchase(), { key });

    expect(second.status, second.text).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-100 answers a repetition with the order of the old price', async () => {
    const key = randomUUID();
    const first = await shop.buy(shop.purchase(), { key });
    await shop.query('UPDATE products SET price_cents = 20000');

    const second = await shop.buy(shop.purchase(), { key });

    expect(second.body).toEqual(first.body);
    expect(await shop.query('SELECT total_cents FROM orders')).toEqual([{ total_cents: 32600 }]);
  });

  it('CHEC-79 CHEC-101 does not open an expired order again', async () => {
    const key = randomUUID();
    await shop.buy(shop.purchase(), { key });
    await shop.query(`UPDATE orders SET status = 'expired', holds_capacity = false`);

    const answer = await shop.buy(shop.purchase(), { key });

    expect(answer.status, answer.text).toBe(409);
    expect(answer.body).toEqual({ code: 'ORDER_EXPIRED', message: expect.any(String) });
    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 2 });
  });

  it('CHEC-72 takes the store from the address, never from the body', async () => {
    const answer = await shop.buy(shop.purchase({ tenantId: shop.stores.b, slug: 'loja-b' }));

    expect(answer.status, answer.text).toBe(201);
    expect(await shop.kept()).toMatchObject({ orders: 1 });
    expect(await shop.kept(shop.stores.b)).toEqual(NOTHING);
  });

  it('CHEC-94 answers 409 with what changed', async () => {
    const answer = await shop.buy(shop.purchase({ seenFeeCents: 1500 }));

    expect(answer.status, answer.text).toBe(409);
    expect(answer.body).toEqual({
      code: 'PRICES_CHANGED',
      message: expect.any(String),
      details: {
        priceChanges: [],
        feeChange: { seenFeeCents: 1500, feeCents: 1800 },
        totalCents: 32600,
      },
    });
  });

  // Each reason of a 409 has a code of its own, which the screen tells apart.
  it.each([
    ['SLOT_FULL', () => shop.setCapacity(1), () => ({})],
    [
      'SLOT_UNAVAILABLE',
      () => null,
      () => ({ slot: { windowId: shop.windowId, date: '2027-01-10' } }),
    ],
    ['PRICES_CHANGED', () => null, () => ({ seenFeeCents: 1500 })],
    [
      'PRODUCT_UNAVAILABLE',
      () => shop.query('UPDATE products SET is_available = false'),
      () => ({}),
    ],
    [
      'FULFILLMENT_UNAVAILABLE',
      () => shop.query('UPDATE delivery_zones SET is_active = false'),
      () => ({}),
    ],
  ])('CHEC-101 answers 409 with the code %s', async (code, arrange, changes) => {
    await arrange();

    const answer = await shop.buy(shop.purchase(changes()));

    expect(answer.status, answer.text).toBe(409);
    expect(answer.body).toMatchObject({ code });
    expect(await shop.kept()).toMatchObject({ orders: 0, reserved: 0 });
  });

  it('CHEC-09 answers 422 to an invalid field and keeps nothing', async () => {
    const answer = await shop.buy(shop.purchase({ buyer: undefined }));

    expect(answer.status, answer.text).toBe(422);
    expect(answer.body).toMatchObject({ fields: [{ path: 'buyer', code: 'REQUIRED' }] });
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it('CHEC-81 writes who was served and why not, without any personal data', async () => {
    const message = shop.purchase({ items: [shop.line({ message: 'Parabéns' })] });
    const created = await shop.buy(message);
    await shop.setCapacity(1);
    await shop.query('UPDATE capacity_slots SET capacity_units = 2');
    const refused = await shop.buy(message);
    expect([created.status, refused.status], refused.text).toEqual([201, 409]);

    const record = await shop.api.app.waitForLog(({ msg }) => msg === 'order refused');

    expect(record).toMatchObject({
      tenantId: shop.stores.a,
      failure: 'SLOT_FULL',
      correlationId: expect.any(String),
    });
    expect(shop.api.app.logs()).toContainEqual(
      expect.objectContaining({
        msg: 'order created',
        tenantId: shop.stores.a,
        correlationId: expect.any(String),
      }),
    );
    for (const value of PERSONAL) expect(shop.api.app.rawLogs()).not.toContain(value);
  });
});
