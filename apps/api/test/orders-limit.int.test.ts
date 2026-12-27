import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATE, NOW, OrdersApi } from './orders-api.js';

const HOUR = 60 * 60 * 1_000;

describe('limit of purchases of one address', () => {
  let shop: OrdersApi;
  /** A new one in each test: the api counts for as long as it runs. */
  let ip: string;

  beforeAll(async () => {
    shop = await OrdersApi.start();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
    await shop.setCapacity(50);
    ip = shop.newAddress();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await shop?.api.stop();
  });

  const buy = (changes: object = {}) => shop.buy(shop.purchase(), { ip, ...changes });

  async function buyTimes(times: number, send = () => buy()): Promise<number[]> {
    const statuses = [];
    for (let i = 0; i < times; i += 1) statuses.push((await send()).status);
    return statuses;
  }

  const ten = (status: number) => Array<number>(10).fill(status);

  it('CHEC-66 answers 429 to the 11th purchase in an hour, and takes no place', async () => {
    expect(await buyTimes(10)).toEqual(ten(201));
    const before = await shop.kept();

    const answer = await fetch(`${shop.api.app.url}/api/v1/stores/loja-a/orders`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
        'Idempotency-Key': randomUUID(),
        'X-Forwarded-For': ip,
      },
      body: JSON.stringify(shop.purchase()),
    });

    expect(answer.status).toBe(429);
    expect(answer.headers.get('retry-after')).toBe('3600');
    expect(await answer.json()).toMatchObject({ code: 'TOO_MANY_ATTEMPTS' });
    expect(await shop.kept()).toEqual(before);
  });

  it('CHEC-66 lets the address buy again after an hour', async () => {
    await buyTimes(10);

    vi.setSystemTime(NOW.getTime() + HOUR - 1_000);
    expect((await buy()).status).toBe(429);
    vi.setSystemTime(NOW.getTime() + HOUR);
    expect((await buy()).status).toBe(201);
  });

  it('CHEC-66 does not hold the other addresses', async () => {
    await buyTimes(10);

    expect((await buy({ ip: shop.newAddress() })).status).toBe(201);
  });

  it('CHEC-66 accepts 10 of 20 purchases that arrive together', async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, () => buy()));

    const statuses = answers.map(({ status }) => status).sort();
    expect(statuses).toEqual([...ten(201), ...ten(429)]);
    expect(await shop.kept()).toMatchObject({ orders: 10, reserved: 20 });
  });

  it('CHEC-68 adds up the purchases of every store', async () => {
    const windowId = await shop.addWindow(shop.stores.b);
    const productId = await shop.addProduct(shop.stores.b, 'Orquídea', 15400);
    const ofB = shop.purchase({
      items: [shop.line({ productId })],
      slot: { windowId, date: DATE },
    });

    await buyTimes(5);
    expect(await buyTimes(5, () => shop.buy(ofB, { ip, slug: 'loja-b' }))).toEqual(
      Array(5).fill(201),
    );

    expect((await buy()).status).toBe(429);
    expect((await shop.buy(ofB, { ip, slug: 'loja-b' })).status).toBe(429);
  });

  it('CHEC-113 does not count the repetition of an order, and answers it past the limit', async () => {
    const key = randomUUID();
    expect(await buyTimes(12, () => buy({ key }))).toEqual(Array(12).fill(201));

    expect(await buyTimes(9)).toEqual(Array(9).fill(201));
    expect((await buy()).status).toBe(429);
    expect((await buy({ key })).status).toBe(201);
  });

  it('CHEC-113 gives the order to a double click, and counts it once', async () => {
    const key = randomUUID();

    const [first, second] = await Promise.all([buy({ key }), buy({ key })]);

    expect([first.status, second.status], second.text).toEqual([201, 201]);
    expect(second.body).toEqual(first.body);
    expect(await buyTimes(9)).toEqual(Array(9).fill(201));
    expect((await buy()).status).toBe(429);
  });

  it('CHEC-113 gives the order to a double click at the last attempt', async () => {
    await buyTimes(9);
    const key = randomUUID();

    const [first, second] = await Promise.all([buy({ key }), buy({ key })]);

    expect([first.status, second.status], second.text).toEqual([201, 201]);
    expect(second.body).toEqual(first.body);
  });

  it.each<[string, number, () => Promise<() => ReturnType<typeof buy>>]>([
    [
      'a full time',
      409,
      async () => {
        await shop.setCapacity(1);
        return () => buy();
      },
    ],
    [
      'a changed price',
      409,
      async () => () => shop.buy(shop.purchase({ seenFeeCents: 1 }), { ip }),
    ],
    [
      'the product of another store',
      404,
      async () => {
        const items = [shop.line({ productId: randomUUID() })];
        return () => shop.buy(shop.purchase({ items }), { ip });
      },
    ],
    [
      'a store off the air',
      404,
      async () => {
        await shop.query(`UPDATE tenants SET is_published = false WHERE slug = 'loja-b'`);
        return () => buy({ slug: 'loja-b' });
      },
    ],
    ['a store that does not exist', 404, async () => () => buy({ slug: 'nenhuma' })],
    ['an invalid field', 422, async () => () => shop.buy(shop.purchase({ items: [] }), { ip })],
    ['no key', 400, async () => () => buy({ key: '' })],
    [
      'a key used with other data',
      422,
      async () => {
        const key = randomUUID();
        await shop.buy(shop.purchase(), { key });
        return () => shop.buy(shop.purchase({ recipient: null }), { ip, key });
      },
    ],
  ])('CHEC-114 counts a purchase refused for %s', async (_, status, prepare) => {
    const send = await prepare();

    expect(await buyTimes(10, send)).toEqual(ten(status));
    expect((await send()).status).toBe(429);
    await shop.setCapacity(50);
    expect((await buy()).status).toBe(429);
  });
});
