import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmOrder } from '../src/orders/application/confirm-order.js';
import { ExpireOrder } from '../src/orders/application/expire-order.js';
import { NOW, OrdersApi } from './orders-api.js';

const MINUTE = 60_000;
const after = (milliseconds: number) => new Date(NOW.getTime() + milliseconds);
const EXPIRED = { code: 'ORDER_EXPIRED' };

describe('the confirmation of a paid order', () => {
  let shop: OrdersApi;
  let confirmation: ConfirmOrder;
  let expiry: ExpireOrder;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    confirmation = shop.api.app.app.get(ConfirmOrder, { strict: false });
    expiry = shop.api.app.app.get(ExpireOrder, { strict: false });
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

  const confirm = (id: string) => confirmation.execute(shop.stores.a, id);

  /** An order that waits for payment, with a page that ends 15 minutes after NOW. */
  async function buy(): Promise<string> {
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>(
      'SELECT id FROM orders ORDER BY code DESC LIMIT 1',
    );
    return order!.id;
  }

  /** Everything that a confirmation may change. */
  async function read(id: string) {
    const [order] = await shop.query<{ status: string; version: number; payment: string | null }>(
      `SELECT o.status, o.version, p.status AS payment FROM orders o
       LEFT JOIN payments p ON p.tenant_id = o.tenant_id AND p.order_id = o.id
       WHERE o.id = $1`,
      [id],
    );
    const changes = await shop.query(
      `SELECT from_status, to_status, actor_user_id, created_at FROM order_status_history
       WHERE order_id = $1 AND to_status <> 'pending_payment' ORDER BY created_at`,
      [id],
    );
    return { ...order!, changes };
  }

  const confirmedAt = (createdAt: Date) => ({
    status: 'confirmed',
    version: 2,
    payment: 'paid',
    changes: [
      {
        from_status: 'pending_payment',
        to_status: 'confirmed',
        actor_user_id: null,
        created_at: createdAt,
      },
    ],
  });

  const waiting = { status: 'pending_payment', version: 1, payment: 'pending', changes: [] };

  /** The places taken in each record, beside what the orders that hold them add up to. */
  const places = () =>
    shop.query<{ reserved: number; ordered: number }>(
      `SELECT s.reserved_units AS reserved,
              coalesce(sum(o.units) FILTER (WHERE o.holds_capacity), 0)::int AS ordered
       FROM capacity_slots s
       LEFT JOIN orders o ON o.tenant_id = s.tenant_id AND o.slot_id = s.id
       GROUP BY s.tenant_id, s.id`,
    );

  it('PEDI-106 writes the order, the payment and the history, with the system as author', async () => {
    const id = await buy();
    vi.setSystemTime(after(3 * MINUTE));

    await confirm(id);

    expect(await read(id)).toEqual(confirmedAt(after(3 * MINUTE)));
  });

  it('PEDI-106 writes nothing when the history cannot be written', async () => {
    const id = await buy();
    await shop.query(`CREATE FUNCTION refuse_history() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$`);
    await shop.query(`CREATE TRIGGER refuse BEFORE INSERT ON order_status_history
      FOR EACH ROW EXECUTE FUNCTION refuse_history()`);

    try {
      await expect(confirm(id)).rejects.toThrow('refused by the test');
    } finally {
      await shop.query('DROP FUNCTION refuse_history CASCADE');
    }

    expect(await read(id)).toEqual(waiting);
  });

  it('PEDI-107 keeps the places that the order already held', async () => {
    const id = await buy();

    await confirm(id);

    expect(await read(id)).toMatchObject({ status: 'confirmed' });
    expect(await places()).toEqual([{ reserved: 2, ordered: 2 }]);
  });

  it('PEDI-109 confirms until the last millisecond of the page', async () => {
    const id = await buy();
    vi.setSystemTime(after(15 * MINUTE - 1));

    await confirm(id);

    expect(await read(id)).toMatchObject({ status: 'confirmed' });
  });

  it('PEDI-109 refuses when the time of the page has ended, and changes nothing', async () => {
    const id = await buy();
    vi.setSystemTime(after(15 * MINUTE));

    await expect(confirm(id)).rejects.toMatchObject(EXPIRED);

    expect(await read(id)).toEqual(waiting);
  });

  it('PEDI-109 refuses an order without a page of payment', async () => {
    const id = await buy();
    await shop.query('TRUNCATE payments, provider_checkouts');

    await expect(confirm(id)).rejects.toMatchObject(EXPIRED);

    expect(await read(id)).toEqual({ ...waiting, payment: null });
  });

  it('PEDI-109 refuses an order that expired', async () => {
    const id = await buy();
    await expiry.execute(shop.stores.a, id);
    const before = await read(id);

    await expect(confirm(id)).rejects.toMatchObject(EXPIRED);

    expect(before.status).toBe('expired');
    expect(await read(id)).toEqual(before);
  });

  it.each(['confirmed', 'in_preparation', 'ready', 'out_for_delivery', 'completed'])(
    'PEDI-110 answers with success, writing nothing, to an order already %s',
    async (status) => {
      const id = await buy();
      await confirm(id);
      await shop.query('UPDATE orders SET status = $1', [status]);
      const before = await read(id);
      // Even after the time of the page.
      vi.setSystemTime(after(60 * MINUTE));

      await confirm(id);

      expect(before.changes).toHaveLength(1);
      expect(await read(id)).toEqual(before);
    },
  );

  it('PEDI-110 keeps one record of 50 confirmations at once', async () => {
    const id = await buy();

    await Promise.all(Array.from({ length: 50 }, () => confirm(id)));

    expect(await read(id)).toEqual(confirmedAt(NOW));
  });

  /**
   * Holds the row of the order until both changes wait for it, in the order given. So they truly
   * dispute it, and each one comes first when the test wants.
   */
  async function dispute(id: string, changes: (() => Promise<unknown>)[]) {
    const client = new Client({ connectionString: shop.api.database.container.getConnectionUri() });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT 1 FROM orders WHERE id = $1 FOR UPDATE', [id]);
      const answers = [];
      for (const change of changes) {
        answers.push(Promise.allSettled([change()]));
        await vi.waitFor(async () => {
          const held = await shop.query('SELECT 1 FROM pg_locks WHERE NOT granted');
          expect(held).toHaveLength(answers.length);
        });
      }
      await client.query('COMMIT');
      return (await Promise.all(answers)).flat();
    } finally {
      await client.end();
    }
  }

  it('PEDI-111 applies only one of confirmation and expiry, in 20 rounds', async () => {
    await shop.setCapacity(40);
    const winners = [];
    for (let round = 0; round < 20; round += 1) {
      const id = await buy();
      const changes = [() => confirm(id), () => expiry.execute(shop.stores.a, id)];
      const confirmsFirst = round % 2 === 0;

      const answers = await dispute(id, confirmsFirst ? changes : changes.reverse());

      const { status, changes: written } = await read(id);
      const confirmation = answers[confirmsFirst ? 0 : 1]!;
      winners.push(status);
      expect(written).toHaveLength(1);
      expect(confirmation.status).toBe(status === 'confirmed' ? 'fulfilled' : 'rejected');
      const [record] = await places();
      expect(record!.reserved).toBe(record!.ordered);
    }

    expect(winners).toEqual(Array.from({ length: 10 }, () => ['confirmed', 'expired']).flat());
  }, 60_000);
});
