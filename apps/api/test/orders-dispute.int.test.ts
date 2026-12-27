import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, OrdersApi } from './orders-api.js';

const BUYERS = 50;
const PLACES = 10;

describe('dispute for the places of a time', () => {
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

  /** The places taken in each record, beside what the orders that hold them add up to. */
  const placesByRecord = () =>
    shop.query(
      `SELECT s.reserved_units AS reserved,
              coalesce(sum(o.units) FILTER (WHERE o.holds_capacity), 0)::int AS ordered
       FROM capacity_slots s
       LEFT JOIN orders o ON o.tenant_id = s.tenant_id AND o.slot_id = s.id
       GROUP BY s.tenant_id, s.id`,
    );

  it.each([1, 2, 3])(
    'CHEC-15 CHEC-16 gives 10 places to 10 of 50 purchases at once, round %i',
    async () => {
      const purchase = shop.purchase({ items: [shop.line({ quantity: 1 })] });

      const answers = await Promise.all(Array.from({ length: BUYERS }, () => shop.buy(purchase)));

      const results = answers.map(({ status, body }) =>
        status === 201 ? 'accepted' : `${status} ${(body as { code: string }).code}`,
      );
      expect(results.sort()).toEqual([
        ...Array<string>(BUYERS - PLACES).fill('409 SLOT_FULL'),
        ...Array<string>(PLACES).fill('accepted'),
      ]);
      expect(await shop.kept()).toMatchObject({ orders: PLACES, lastCode: 1010, reserved: PLACES });
      expect(await placesByRecord()).toEqual([{ reserved: PLACES, ordered: PLACES }]);
    },
  );
});
