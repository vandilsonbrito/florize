import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpireOrder } from '../src/orders/application/expire-order.js';
import { NOTHING, NOW, OrdersApi } from './orders-api.js';

// Longer than a query and the ROLLBACK after it wait, 2 seconds each.
const LOCKED_MS = 5_000;
const TEST_LIMIT_MS = 30_000;

describe(
  'a statement stuck behind a lock for longer than the api waits',
  { timeout: TEST_LIMIT_MS },
  () => {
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

    async function whileLocked<T>(lock: string, work: () => Promise<T>) {
      const client = new Client({
        connectionString: shop.api.database.container.getConnectionUri(),
      });
      await client.connect();
      try {
        await client.query('BEGIN');
        await client.query(lock);
        const [outcome] = await Promise.all([
          work().then(
            (value) => ({ value, error: null }),
            (error: unknown) => ({ value: null, error }),
          ),
          sleep(LOCKED_MS).then(() => client.query('COMMIT')),
        ]);
        return outcome;
      } finally {
        await client.end();
      }
    }

    const expectNoOpenTransaction = () =>
      vi.waitFor(async () => {
        const open = await shop.query(
          `SELECT state, query FROM pg_stat_activity
           WHERE datname = current_database() AND state LIKE 'idle in transaction%'`,
        );
        expect(open).toEqual([]);
      });

    /** The next purchase is what would save what was left in a connection. */
    async function expectStillServing(reservedBefore: number) {
      const answer = await shop.buy();
      expect(answer.status, answer.text).toBe(201);
      expect((await shop.kept()).reserved).toBe(reservedBefore + 2);
    }

    it('CHEC-14 CHEC-18 takes no place when the record of the time is locked', async () => {
      await shop.buy();
      const before = await shop.kept();

      const { value } = await whileLocked('SELECT 1 FROM capacity_slots FOR UPDATE', () =>
        shop.buy(),
      );

      expect(value?.status, value?.text).toBe(503);
      await expectNoOpenTransaction();
      await expectStillServing(before.reserved);
      expect((await shop.kept()).orders).toBe(before.orders + 1);
    });

    it.each(['order_items', 'outbox_messages'])(
      'CHEC-14 never saves half of an order when %s is locked',
      async (table) => {
        const { value } = await whileLocked(`LOCK TABLE ${table} IN EXCLUSIVE MODE`, () =>
          shop.buy(),
        );

        expect(value?.status, value?.text).toBe(503);
        await expectNoOpenTransaction();
        expect(await shop.kept()).toEqual(NOTHING);
        await expectStillServing(0);
        expect(await shop.kept()).toMatchObject({ orders: 1, items: 1, history: 1, tasks: 1 });
      },
    );

    it('CHEC-53 expires an order whole or not at all, and the next attempt ends it', async () => {
      await shop.buy();
      const expiry = shop.api.app.app.get(ExpireOrder, { strict: false });
      const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
      const expire = () => expiry.execute(shop.stores.a, order!.id);
      const state = () =>
        shop.query(
          `SELECT status, holds_capacity,
                  (SELECT count(*)::int FROM order_status_history) AS history
           FROM orders`,
        );

      // The history is the last thing written: the status and the places were already changed.
      const { error } = await whileLocked(
        'LOCK TABLE order_status_history IN EXCLUSIVE MODE',
        expire,
      );

      expect(error).not.toBeNull();
      await expectNoOpenTransaction();
      expect(await state()).toEqual([
        { status: 'pending_payment', holds_capacity: true, history: 1 },
      ]);
      expect((await shop.kept()).reserved).toBe(2);

      await expire();

      expect(await state()).toEqual([{ status: 'expired', holds_capacity: false, history: 2 }]);
      expect((await shop.kept()).reserved).toBe(0);
    });

    // Not of the orders: the connection is of every write of the api.
    it('keeps nothing of a product whose save got stuck', async () => {
      const owner = await shop.api.signUp('Marina Lopes', {
        tenantId: shop.stores.a,
        role: 'owner',
      });
      const save = (name: string) =>
        shop.api.send('POST', '/products', {
          cookie: owner.cookie,
          body: { id: randomUUID(), name, description: null, priceCents: 100, photoIds: [] },
        });
      const names = () =>
        shop.query(`SELECT name FROM products WHERE price_cents = 100 ORDER BY name`);

      const { value } = await whileLocked('LOCK TABLE product_images IN EXCLUSIVE MODE', () =>
        save('Preso'),
      );

      expect(value?.status, value?.text).toBe(503);
      await expectNoOpenTransaction();
      const next = await save('Seguinte');
      expect(next.status, next.text).toBe(201);
      expect(await names()).toEqual([{ name: 'Seguinte' }]);
    });
  },
);
