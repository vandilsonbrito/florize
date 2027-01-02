import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmOrder } from '../src/orders/application/confirm-order.js';
import { NOW, OrdersApi } from './orders-api.js';
import type { Person } from './store-api.js';

const MINUTE = 60_000;
const after = (minutes: number) => new Date(NOW.getTime() + minutes * MINUTE);
const NOT_FOUND = { status: 404, text: '{"code":"NOT_FOUND","message":"Not found"}' };
const STATUSES = [
  'pending_payment',
  'confirmed',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
  'expired',
  'cancelled',
];

describe('the advance of the status of an order', () => {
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

  const advance = (id: string, body: object, person: Partial<Person> = tiago) =>
    shop.api.send('POST', `/store/orders/${id}/status`, { cookie: person.cookie, body });

  /** A paid order, in its second version. */
  async function buy(purchase: object = shop.purchase()): Promise<string> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>(
      'SELECT id FROM orders ORDER BY code DESC LIMIT 1',
    );
    await shop.api.app.app.get(ConfirmOrder, { strict: false }).execute(shop.stores.a, order!.id);
    return order!.id;
  }

  async function read(id: string) {
    const [order] = await shop.query<{ status: string; version: number; changes: number }>(
      `SELECT status, version,
         (SELECT count(*)::int FROM order_status_history h WHERE h.order_id = o.id) AS changes
       FROM orders o WHERE id = $1`,
      [id],
    );
    return order!;
  }

  const lastChange = async (id: string) =>
    (
      await shop.query(
        `SELECT from_status, to_status, actor_user_id, created_at FROM order_status_history
         WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1`,
        [id],
      )
    )[0];

  /** Sends one step after the other, and proves what each one saves and answers. */
  async function walk(id: string, steps: [criterion: string, from: string, to: string][]) {
    let version = 2;
    for (const [index, [criterion, from, to]] of steps.entries()) {
      vi.setSystemTime(after(index + 1));

      const answer = await advance(id, { version, status: to });

      version += 1;
      expect(answer.status, `${criterion} ${answer.text}`).toBe(200);
      expect(answer.body).toMatchObject({
        id,
        status: to,
        version,
        history: expect.arrayContaining([
          { status: to, at: after(index + 1).toISOString(), actorName: 'Tiago Reis' },
        ]) as unknown,
      });
      expect(await lastChange(id)).toEqual({
        from_status: from,
        to_status: to,
        actor_user_id: tiago.userId,
        created_at: after(index + 1),
      });
    }
  }

  it('PEDI-34 PEDI-35 PEDI-36 PEDI-38 PEDI-41 takes a delivery to the end', async () => {
    await walk(await buy(), [
      ['PEDI-34', 'confirmed', 'in_preparation'],
      ['PEDI-35', 'in_preparation', 'ready'],
      ['PEDI-36', 'ready', 'out_for_delivery'],
      ['PEDI-38', 'out_for_delivery', 'completed'],
    ]);
  });

  it('PEDI-37 PEDI-41 takes a pickup from ready to completed', async () => {
    await walk(await buy(shop.pickup()), [
      ['PEDI-34', 'confirmed', 'in_preparation'],
      ['PEDI-35', 'in_preparation', 'ready'],
      ['PEDI-37', 'ready', 'completed'],
    ]);
  });

  it.each([
    [
      'delivery',
      [
        'confirmed > in_preparation',
        'in_preparation > ready',
        'ready > out_for_delivery',
        'out_for_delivery > completed',
      ],
    ],
    ['pickup', ['confirmed > in_preparation', 'in_preparation > ready', 'ready > completed']],
  ])(
    'PEDI-40 accepts only the paths of a %s, among all pairs of status',
    async (fulfillment, paths) => {
      const id = await buy(fulfillment === 'pickup' ? shop.pickup() : shop.purchase());
      const accepted = [];
      for (const from of STATUSES) {
        for (const to of STATUSES) {
          await shop.query(
            `UPDATE orders SET status = $1, holds_capacity = $1 <> 'expired' WHERE id = $2`,
            [from, id],
          );
          const before = await read(id);

          const answer = await advance(id, { version: before.version, status: to });

          if (answer.status === 200) {
            accepted.push(`${from} > ${to}`);
          } else {
            expect(answer).toMatchObject({
              status: 409,
              body: { code: 'INVALID_STATUS_CHANGE' },
            });
            expect(await read(id)).toEqual(before);
          }
        }
      }
      expect(accepted).toEqual(paths);
    },
  );

  it('PEDI-41 saves nothing when the history cannot be written', async () => {
    const id = await buy();
    const before = await read(id);
    await shop.query(`CREATE FUNCTION refuse_history() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$`);
    await shop.query(`CREATE TRIGGER refuse BEFORE INSERT ON order_status_history
      FOR EACH ROW EXECUTE FUNCTION refuse_history()`);

    try {
      const answer = await advance(id, { version: 2, status: 'in_preparation' });
      expect(answer.status).toBe(500);
    } finally {
      await shop.query('DROP FUNCTION refuse_history CASCADE');
    }

    expect(await read(id)).toEqual(before);
  });

  it('PEDI-43 accepts the owner too', async () => {
    const id = await buy();
    const marina = await shop.api.signUp('Marina Lopes', {
      tenantId: shop.stores.a,
      role: 'owner',
    });

    const answer = await advance(id, { version: 2, status: 'in_preparation' }, marina);

    expect(answer.status, answer.text).toBe(200);
  });

  it.each([
    {},
    { version: 2 },
    { status: 'in_preparation' },
    { version: '2', status: 'in_preparation' },
    { version: 0, status: 'in_preparation' },
    { version: 2.5, status: 'in_preparation' },
    { version: 2, status: 'delivered' },
  ])('PEDI-40 answers 422 to %j', async (body) => {
    const id = await buy();

    expect(await advance(id, body)).toMatchObject({
      status: 422,
      body: { code: 'VALIDATION_FAILED' },
    });
    expect(await read(id)).toMatchObject({ status: 'confirmed', version: 2 });
  });

  it('PEDI-31 answers the same 404 to an order of another store and to a missing one', async () => {
    const id = await buy();
    const bia = await shop.api.signUp('Bia Ramos', { tenantId: shop.stores.b, role: 'owner' });
    const change = { version: 2, status: 'in_preparation' };

    expect(await advance(id, change, bia)).toMatchObject(NOT_FOUND);
    expect(await advance(randomUUID(), change)).toMatchObject(NOT_FOUND);
    expect(await advance('1001', change)).toMatchObject(NOT_FOUND);
    expect(await read(id)).toMatchObject({ status: 'confirmed', version: 2 });
  });

  it('PEDI-86 answers 401 without a session, and 403 to who left the team', async () => {
    const id = await buy();
    const change = { version: 2, status: 'in_preparation' };

    expect(await advance(id, change, {})).toMatchObject({ status: 401 });
    await shop.api.changeMembership(tiago, 'revoked_at = now()');
    expect(await advance(id, change)).toMatchObject({ status: 403 });

    expect(await read(id)).toMatchObject({ status: 'confirmed', version: 2 });
  });

  it('PEDI-50 tells who changed the order, and when, to who sends an old version', async () => {
    const id = await buy();
    const marina = await shop.api.signUp('Marina Lopes', {
      tenantId: shop.stores.a,
      role: 'owner',
    });
    vi.setSystemTime(after(5));
    await advance(id, { version: 2, status: 'in_preparation' }, marina);
    const before = await read(id);

    // Neither a step that fits the old screen nor one that fits the current status.
    for (const status of ['in_preparation', 'ready']) {
      expect(await advance(id, { version: 2, status })).toMatchObject({
        status: 409,
        body: {
          code: 'ORDER_CHANGED',
          details: {
            version: 3,
            status: 'in_preparation',
            actorName: 'Marina Lopes',
            changedAt: after(5).toISOString(),
          },
        },
      });
    }
    expect(await read(id)).toEqual(before);
  });

  it('PEDI-50 names nobody when the system made the change', async () => {
    const id = await buy();

    expect(await advance(id, { version: 1, status: 'in_preparation' })).toMatchObject({
      status: 409,
      body: { details: { version: 2, status: 'confirmed', actorName: null } },
    });
  });

  /** Holds the row of the order until both changes wait for it, so that they truly dispute it. */
  async function together<T>(id: string, changes: (() => Promise<T>)[]): Promise<T[]> {
    const client = new Client({ connectionString: shop.api.database.container.getConnectionUri() });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT 1 FROM orders WHERE id = $1 FOR UPDATE', [id]);
      const answers = Promise.all(changes.map((change) => change()));
      await vi.waitFor(async () => {
        const waiting = await shop.query('SELECT 1 FROM pg_locks WHERE NOT granted');
        expect(waiting).toHaveLength(changes.length);
      });
      await client.query('COMMIT');
      return await answers;
    } finally {
      await client.end();
    }
  }

  it('PEDI-53 applies one of two equal changes at once, in 20 rounds', async () => {
    const id = await buy();
    for (let round = 0; round < 20; round += 1) {
      await shop.query(`UPDATE orders SET status = 'confirmed'`);
      const before = await read(id);
      const change = () => advance(id, { version: before.version, status: 'in_preparation' });

      const answers = await together(id, [change, change]);

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(answers.find(({ status }) => status === 409)!.body).toMatchObject({
        code: 'ORDER_CHANGED',
      });
      expect(await read(id)).toEqual({
        status: 'in_preparation',
        version: before.version + 1,
        changes: before.changes + 1,
      });
    }
  }, 60_000);

  it('PEDI-104 advances the orders of a store that is no longer published', async () => {
    const id = await buy();
    await shop.query('UPDATE tenants SET is_published = false');

    const answer = await advance(id, { version: 2, status: 'in_preparation' });

    expect(answer.status, answer.text).toBe(200);
  });

  it('PEDI-33 logs the ids of the order and of the person, saved or refused', async () => {
    const id = await buy();
    shop.api.app.clearLogs();

    await advance(id, { version: 2, status: 'in_preparation' });
    await advance(id, { version: 2, status: 'in_preparation' });

    const ids = { orderId: id, userId: tiago.userId, tenantId: shop.stores.a };
    const logs = shop.api.app.logs();
    for (const msg of ['order status saved', 'order status refused']) {
      expect(logs).toContainEqual(expect.objectContaining({ msg, ...ids }));
    }
    expect(JSON.stringify(logs)).not.toMatch(/Célia|Rafael|Tiago|rafael@|Fictícia/);
  });
});
