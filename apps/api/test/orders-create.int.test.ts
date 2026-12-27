import { createHash, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateOrder } from '../src/orders/application/create-order.js';
import { createOrderSchema } from '../src/orders/presentation/create-order.schema.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { DATE, NOTHING, NOW, OrdersApi } from './orders-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const IN_20_MINUTES = new Date(NOW.getTime() + 20 * 60_000);
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('creation of an order', () => {
  let shop: OrdersApi;
  let orders: CreateOrder;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    orders = shop.api.app.app.get(CreateOrder);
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

  const create = (purchase: object = shop.purchase(), tenantId = shop.stores.a) =>
    orders.execute(tenantId, randomUUID(), createOrderSchema.parse(purchase));

  const readOrders = () =>
    shop.query<Record<string, unknown>>('SELECT * FROM orders ORDER BY code');

  const twoLines = () => [
    shop.line({ message: 'Parabéns' }),
    shop.line({ productId: shop.basket, quantity: 1, seenPriceCents: 8990 }),
  ];

  it('CHEC-13 keeps a waiting order and takes one place for each arrangement', async () => {
    await create(shop.purchase({ items: twoLines() }));

    expect(await readOrders()).toMatchObject([
      {
        status: 'pending_payment',
        holds_capacity: true,
        units: 3,
        items_total_cents: 39790,
        delivery_fee_cents: 1800,
        total_cents: 41590,
        fulfillment_type: 'delivery',
        buyer_name: 'Rafael Nogueira',
        buyer_email: 'rafael@exemplo.com',
        buyer_phone: '41900000142',
        recipient_name: 'Célia Nogueira',
        recipient_phone: null,
        is_buyer_recipient: false,
        delivery_cep: 80420000,
        delivery_street: 'Rua Fictícia',
        delivery_number: '85',
        delivery_complement: null,
        delivery_neighborhood: 'Batel',
        delivery_city: 'Curitiba',
        created_at: NOW,
        reservation_ends_at: IN_20_MINUTES,
      },
    ]);
    expect(await shop.kept()).toEqual({
      orders: 1,
      items: 2,
      history: 1,
      links: 1,
      tasks: 1,
      lastCode: 1001,
      reserved: 3,
    });
  });

  it('CHEC-04 writes the buyer as who receives', async () => {
    await create(shop.purchase({ recipient: null }));

    expect(await readOrders()).toMatchObject([
      {
        recipient_name: 'Rafael Nogueira',
        recipient_phone: '41900000142',
        is_buyer_recipient: true,
      },
    ]);
  });

  it('CHEC-116 keeps who picks up, with no fee and no address', async () => {
    await create(shop.pickup({ recipient: { name: 'Célia Nogueira', phone: '41900000199' } }));

    expect(await readOrders()).toMatchObject([
      {
        fulfillment_type: 'pickup',
        delivery_fee_cents: 0,
        total_cents: 30800,
        recipient_name: 'Célia Nogueira',
        recipient_phone: '41900000199',
        delivery_cep: null,
        delivery_street: null,
      },
    ]);
  });

  it('CHEC-82 writes the first status in the history, by the system', async () => {
    await create();

    expect(await shop.query('SELECT * FROM order_status_history')).toMatchObject([
      { from_status: null, to_status: 'pending_payment', actor_user_id: null, created_at: NOW },
    ]);
  });

  it('CHEC-13 leaves a task that expires the order in 20 minutes', async () => {
    await create();

    const [order] = await readOrders();
    expect(await shop.query('SELECT * FROM outbox_messages')).toMatchObject([
      {
        type: 'order.expire',
        tenant_id: shop.stores.a,
        record_id: order!.id,
        available_at: IN_20_MINUTES,
      },
    ]);
  });

  it('CHEC-28 numbers the orders of each store from 1001', async () => {
    const windowOfB = await shop.addWindow(shop.stores.b);
    const productOfB = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    await create();
    await create();
    await create(
      shop.purchase({
        items: [shop.line({ productId: productOfB })],
        slot: { windowId: windowOfB, date: DATE },
      }),
      shop.stores.b,
    );

    const codes = await shop.query('SELECT tenant_id, code FROM orders ORDER BY created_at, id');
    expect(codes).toEqual([
      { tenant_id: shop.stores.a, code: '1001' },
      { tenant_id: shop.stores.a, code: '1002' },
      { tenant_id: shop.stores.b, code: '1001' },
    ]);
  });

  it('CHEC-28 gives a secret token, of which the database keeps only the hash', async () => {
    const { id } = await create();

    const [order] = await readOrders();
    expect(id).toBe(order!.id);
    // It comes from the secret of the server and the id, never from the number.
    const token = createLinkToken(TEST_LINK_TOKEN_SECRET, 'order', id);
    expect(token).toMatch(/^[\w-]{43}$/);
    const links = await shop.query(
      `SELECT encode(token_hash, 'hex') AS hash, tenant_id, order_id FROM order_links`,
    );
    expect(links).toEqual([{ hash: sha256(token), tenant_id: shop.stores.a, order_id: order!.id }]);
  });

  it('CHEC-22 keeps what was bought when the product changes later', async () => {
    await create(shop.purchase({ items: [shop.line({ message: 'Parabéns' })] }));

    await shop.query(`UPDATE products SET name = 'Outro', price_cents = 1 WHERE id = $1`, [
      shop.bouquet,
    ]);

    expect(await shop.query('SELECT * FROM order_items')).toMatchObject([
      {
        product_id: shop.bouquet,
        product_name: 'Buquê',
        unit_price_cents: 15400,
        quantity: 2,
        message: 'Parabéns',
      },
    ]);
  });

  it('CHEC-17 takes all the arrangements of a purchase, or none', async () => {
    const units = (quantity: number) => shop.purchase({ items: [shop.line({ quantity })] });
    await create(units(8));

    await expect(create(units(3))).rejects.toMatchObject({ code: 'SLOT_FULL' });
    expect(await shop.kept()).toMatchObject({ orders: 1, items: 1, lastCode: 1001, reserved: 8 });

    await create(units(2));
    expect(await shop.kept()).toMatchObject({ orders: 2, lastCode: 1002, reserved: 10 });
  });

  it('CHEC-73 accepts 20 arrangements in a time with 20 places', async () => {
    await shop.setCapacity(20);

    await create(shop.purchase({ items: [shop.line({ quantity: 20 })] }));

    expect(await shop.kept()).toMatchObject({ orders: 1, reserved: 20 });
  });

  it('CHEC-94 refuses a price or a fee that the customer did not see', async () => {
    const purchase = shop.purchase({
      items: [shop.line({ seenPriceCents: 10000 })],
      seenFeeCents: 1500,
    });

    await expect(create(purchase)).rejects.toMatchObject({
      code: 'PRICES_CHANGED',
      details: {
        priceChanges: [
          { productId: shop.bouquet, name: 'Buquê', seenPriceCents: 10000, priceCents: 15400 },
        ],
        feeChange: { seenFeeCents: 1500, feeCents: 1800 },
        totalCents: 32600,
      },
    });
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it.each(['is_available = false', 'is_available = false, archived_at = now()'])(
    'CHEC-24 CHEC-99 names the product out of sale and the total without it: %s',
    async (change) => {
      await shop.query(`UPDATE products SET ${change} WHERE id = $1`, [shop.basket]);

      await expect(create(shop.purchase({ items: twoLines() }))).rejects.toMatchObject({
        code: 'PRODUCT_UNAVAILABLE',
        details: { unavailable: [{ productId: shop.basket, name: 'Cesta' }], totalCents: 32600 },
      });
      expect(await shop.kept()).toEqual(NOTHING);
    },
  );

  it.each([
    ['CHEC-25 a CEP of no area', 'SELECT 1', '01000000'],
    ['CHEC-25 a CEP of an area turned off', 'UPDATE delivery_zones SET is_active = false', null],
  ])('%s is refused', async (_, change, cep) => {
    await shop.query(change);
    const { address } = shop.purchase();

    const purchase = shop.purchase({ address: { ...address, cep: cep ?? address.cep } });

    await expect(create(purchase)).rejects.toMatchObject({ code: 'FULFILLMENT_UNAVAILABLE' });
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it('CHEC-26 refuses a pickup that the store does not offer', async () => {
    await shop.query('UPDATE tenants SET is_pickup_enabled = false');

    await expect(create(shop.pickup())).rejects.toMatchObject({
      code: 'FULFILLMENT_UNAVAILABLE',
    });
    expect(await shop.kept()).toEqual(NOTHING);
  });

  it('RN-01 does not sell the product or the time of another store', async () => {
    const productOfB = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    const windowOfB = await shop.addWindow(shop.stores.b);

    for (const purchase of [
      shop.purchase({ items: [shop.line({ productId: productOfB })] }),
      shop.purchase({ slot: { windowId: windowOfB, date: DATE } }),
    ]) {
      await expect(create(purchase)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(await shop.kept()).toEqual(NOTHING);
    expect(await shop.kept(shop.stores.b)).toEqual(NOTHING);
  });

  // One failure for each thing that the creation writes, planted in the database itself.
  it.each([
    'capacity_slots',
    'order_counters',
    'orders',
    'order_items',
    'order_status_history',
    'order_links',
    'outbox_messages',
  ])('CHEC-14 leaves no order and no place taken when %s fails', async (table) => {
    const event = table === 'capacity_slots' ? 'UPDATE' : 'INSERT';
    await shop.query(
      `CREATE OR REPLACE FUNCTION fail_on_purpose() RETURNS trigger LANGUAGE plpgsql
       AS $$ BEGIN RAISE EXCEPTION 'planted failure'; END $$`,
    );
    await shop.query(
      `CREATE TRIGGER planted BEFORE ${event} ON ${table}
       FOR EACH ROW EXECUTE FUNCTION fail_on_purpose()`,
    );
    try {
      await expect(create()).rejects.toThrow('planted failure');
    } finally {
      await shop.query(`DROP TRIGGER planted ON ${table}`);
    }

    expect(await shop.kept()).toEqual(NOTHING);
  });
});
