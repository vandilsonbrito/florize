import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATE, NOW, OrdersApi } from './orders-api.js';
import type { Person } from './store-api.js';

interface Item {
  id: string;
  code: string;
  slot: { id: string };
}

interface Body {
  items: Item[];
  page: number;
  pageSize: number;
  totalItems: number;
}

describe('the orders of a date', () => {
  let shop: OrdersApi;
  let tiago: Person;

  beforeAll(async () => {
    shop = await OrdersApi.start();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
    tiago = await shop.api.signUp('Tiago Reis', { tenantId: shop.stores.a, role: 'staff' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const read = (query = '', person: Partial<Person> = tiago, date = DATE) =>
    shop.api.send('GET', `/store/orders/days/${date}${query}`, { cookie: person.cookie });

  const readBody = async (query = '') => {
    const answer = await read(query);
    expect(answer.status, answer.text).toBe(200);
    return answer.body as Body;
  };

  async function buy(purchase: object = shop.purchase()): Promise<void> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
  }

  /** Copies of the first order, each one made a second before the one copied before it. */
  function copyOrder(copies: number) {
    return shop.query(
      `INSERT INTO orders
       SELECT (jsonb_populate_record(o, jsonb_build_object(
         'id', uuidv7(), 'code', (1001 + n)::text, 'idempotency_key', gen_random_uuid(),
         'created_at', o.created_at - make_interval(secs => n)))).*
       FROM orders o, generate_series(1, $1::int) n`,
      [copies],
    );
  }

  it('PEDI-104 lists the orders of a store that is no longer published', async () => {
    await buy();
    await shop.query('UPDATE tenants SET is_published = false');

    expect((await readBody()).totalItems).toBe(1);
  });

  it('PEDI-14 gives what the line of an order shows, with its time', async () => {
    await buy(
      shop.purchase({
        items: [
          shop.line({ message: 'Com carinho' }),
          shop.line({ productId: shop.basket, quantity: 1, seenPriceCents: 8990 }),
        ],
      }),
    );

    const body = await readBody();

    const id = expect.any(String) as string;
    expect(body).toEqual({
      items: [
        {
          id,
          code: '1001',
          version: 1,
          status: 'pending_payment',
          units: 3,
          fulfillment: 'delivery',
          recipientName: 'Célia Nogueira',
          neighborhood: 'Batel',
          reservationEndsAt: expect.any(String) as string,
          items: [
            { productId: shop.bouquet, productName: 'Buquê', quantity: 2, hasMessage: true },
            { productId: shop.basket, productName: 'Cesta', quantity: 1, hasMessage: false },
          ],
          slot: { id, startsAt: '08:00', endsAt: '12:00', capacity: 10, reserved: 3 },
        },
      ],
      page: 1,
      pageSize: 100,
      totalItems: 1,
    });
  });

  it('PEDI-14 gives 101 orders in two blocks, in the order they were made', async () => {
    await buy();
    await copyOrder(100);

    const first = await readBody('?pageSize=500');
    const second = await readBody('?page=2');

    expect(first).toMatchObject({ page: 1, pageSize: 100, totalItems: 101 });
    expect(second).toMatchObject({ page: 2, pageSize: 100, totalItems: 101 });
    expect([first.items.length, second.items.length]).toEqual([100, 1]);
    // The last copy was made first, and the original last.
    const codes = [...first.items, ...second.items].map(({ code }) => code);
    expect(codes).toEqual(Array.from({ length: 101 }, (_, index) => String(1101 - index)));
  });

  it('PEDI-14 gives only the orders of the date asked for', async () => {
    await buy();

    expect(await readBody()).toMatchObject({ totalItems: 1 });
    expect((await read('', tiago, '2027-01-16')).body).toEqual({
      items: [],
      page: 1,
      pageSize: 100,
      totalItems: 0,
    });
  });

  it.each(['2027-02-30', 'today', '0000-01-01'])('PEDI-14 answers 422 to %s', async (date) => {
    expect(await read('', tiago, date)).toMatchObject({
      status: 422,
      body: { code: 'VALIDATION_FAILED' },
    });
  });

  it('PEDI-23 never gives the orders of another store', async () => {
    const { a, b } = shop.stores;
    await buy();
    const windowId = await shop.addWindow(b);
    const rose = await shop.addProduct(b, 'Rosas', 9000);
    const sale = await shop.buy(
      shop.purchase({
        items: [shop.line({ productId: rose, seenPriceCents: 9000 })],
        slot: { windowId, date: DATE },
      }),
      { slug: 'loja-b' },
    );
    expect(sale.status, sale.text).toBe(201);
    const bia = await shop.api.signUp('Bia Ramos', { tenantId: b, role: 'owner' });

    const ofA = (await read(`?tenantId=${b}`)).body as Body;
    const ofB = (await read(`?tenantId=${a}`, bia)).body as Body;

    const ids = (tenantId: string) =>
      shop.query<{ id: string }>('SELECT id FROM orders WHERE tenant_id = $1', [tenantId]);
    expect(ofA.items.map(({ id }) => ({ id }))).toEqual(await ids(a));
    expect(ofB.items.map(({ id }) => ({ id }))).toEqual(await ids(b));
    expect([ofA.totalItems, ofB.totalItems]).toEqual([1, 1]);
  });

  it('PEDI-24 answers 401 without a session, and 403 without a store', async () => {
    const bia = await shop.api.signUp('Bia Ramos');

    expect(await read('', {})).toMatchObject({ status: 401 });
    expect(await read('', bia)).toMatchObject({ status: 403 });
  });

  it('PEDI-87 keeps the orders of a blocked time and of a closed date', async () => {
    await buy();
    await shop.query('UPDATE capacity_slots SET is_blocked = true');
    await shop.query('INSERT INTO schedule_closures (tenant_id, closed_date) VALUES ($1, $2)', [
      shop.stores.a,
      DATE,
    ]);

    expect(await readBody()).toMatchObject({ totalItems: 1, items: [{ code: '1001' }] });
  });
});
