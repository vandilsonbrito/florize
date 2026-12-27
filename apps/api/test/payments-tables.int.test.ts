import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PaymentRepository } from '../src/payments/infrastructure/payment.repository.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { checkSchemaDrift, migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { createTwoStores, expectIsolated, type TwoStores } from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const INSUFFICIENT_PRIVILEGE = '42501';

const ENDS_AT = new Date('2027-01-01T12:15:00.000Z');

describe('tables of the payments', () => {
  const payments = new PaymentRepository();
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;
  let slots: Record<string, string>;
  let nextCode = 1001;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
    stores = await createTwoStores(service);
    slots = { [stores.a]: await createSlot(stores.a), [stores.b]: await createSlot(stores.b) };
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'TRUNCATE orders CASCADE');
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  /** One record of a date for each store, which its orders point to. */
  async function createSlot(tenantId: string): Promise<string> {
    const hours = {
      startsAt: new Date('1970-01-01T08:00Z'),
      endsAt: new Date('1970-01-01T12:00Z'),
    };
    return service.withTenant(tenantId, async ({ client }) => {
      const window = await client.scheduleWindow.create({
        data: { tenantId, weekday: 6, capacityUnits: 10, ...hours },
      });
      const { id } = await client.capacitySlot.create({
        data: {
          tenantId,
          windowId: window.id,
          slotDate: new Date('2027-01-02'),
          capacityUnits: 10,
          ...hours,
        },
      });
      return id;
    });
  }

  /** An order waiting for its payment. */
  async function createOrder(tenantId = stores.a): Promise<string> {
    return service.withTenant(tenantId, async ({ client }) => {
      const order = await client.order.create({
        data: {
          tenantId,
          slotId: slots[tenantId]!,
          code: String(nextCode++),
          status: 'pending_payment',
          units: 1,
          holdsCapacity: true,
          idempotencyKey: randomUUID(),
          requestHash: new Uint8Array(32),
          fulfillmentType: 'pickup',
          itemsTotalCents: 100,
          deliveryFeeCents: 0,
          totalCents: 100,
          buyerName: 'Rafael',
          buyerEmail: 'rafael@exemplo.com',
          buyerPhone: '41900000142',
          recipientName: 'Rafael',
          isBuyerRecipient: true,
          reservationEndsAt: new Date('2027-01-01T12:20:00Z'),
        },
      });
      return order.id;
    });
  }

  const page = (orderId: string, changes: object = {}) => ({
    orderId,
    amountCents: 100,
    checkoutUrl: `https://pay.example.com/${orderId}`,
    checkoutExpiresAt: ENDS_AT,
    providerCheckoutId: `fake_${randomUUID()}`,
    ...changes,
  });

  const add = (values: ReturnType<typeof page>, tenantId = stores.a) =>
    service.withTenant(tenantId, (tx) => payments.add(tx, values));

  const find = (orderId: string, tenantId = stores.a) =>
    service.withTenant(tenantId, (tx) => payments.findByOrder(tx, orderId));

  const checkouts = () =>
    database.query(
      'florize_app',
      'SELECT provider_checkout_id, tenant_id, order_id FROM provider_checkouts ORDER BY order_id',
    );

  it('CHEC-37 keeps the page of an order, and whose the checkout of the provider is', async () => {
    const orderId = await createOrder();
    const values = page(orderId);

    expect(await find(orderId)).toBeNull();
    await add(values);

    expect(await find(orderId)).toEqual({
      checkoutUrl: values.checkoutUrl,
      checkoutExpiresAt: ENDS_AT,
    });
    // Without a store: a notice of the provider arrives before it is known.
    expect(await checkouts()).toEqual([
      {
        provider_checkout_id: values.providerCheckoutId,
        tenant_id: stores.a,
        order_id: orderId,
      },
    ]);
  });

  it('CHEC-44 keeps at most one payment for each order', async () => {
    const orderId = await createOrder();
    const first = page(orderId);
    await add(first);

    await expect(
      add(page(orderId, { checkoutUrl: 'https://pay.example.com/2' })),
    ).rejects.toThrow();

    expect(await find(orderId)).toMatchObject({ checkoutUrl: first.checkoutUrl });
    expect(await checkouts()).toHaveLength(1);
  });

  it('CHEC-106 keeps a page of its own for each of two open orders', async () => {
    const [first, second] = [await createOrder(), await createOrder()];
    await add(page(first));
    await add(page(second));

    expect((await find(first))!.checkoutUrl).toBe(`https://pay.example.com/${first}`);
    expect((await find(second))!.checkoutUrl).toBe(`https://pay.example.com/${second}`);
    expect(await checkouts()).toHaveLength(2);
  });

  it('RN-01 does not let a store read or write the payment of another', async () => {
    const orderOfB = await createOrder(stores.b);
    await add(page(orderOfB), stores.b);

    expect(await find(orderOfB, stores.a)).toBeNull();
    await expect(add(page(orderOfB), stores.a)).rejects.toThrow();
  });

  it('RN-01 separates the payments of two stores', async () => {
    const orders = { [stores.a]: await createOrder(), [stores.b]: await createOrder(stores.b) };

    await expectIsolated(service, stores, 'payments', (tx) =>
      payments.add(tx, page(orders[tx.tenantId]!)),
    );
  });

  it('refuses what a payment or a checkout cannot be', async () => {
    const orderId = await createOrder();
    const insertPayment = (amount: number, status: string, order = orderId) =>
      database.queryAsSuperuser(
        `INSERT INTO payments
           (tenant_id, order_id, amount_cents, status, checkout_url, checkout_expires_at)
         VALUES ($1, $2, $3, $4, 'https://pay.example.com', now())`,
        [stores.a, order, amount, status],
      );
    const insertCheckout = (id: string, tenantId = stores.a) =>
      database.queryAsSuperuser(
        `INSERT INTO provider_checkouts (provider_checkout_id, tenant_id, order_id)
         VALUES ($1, $2, $3)`,
        [id, tenantId, orderId],
      );

    await expect(insertPayment(0, 'pending')).rejects.toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'payments_amount_ck',
    });
    await expect(insertPayment(100, 'waiting')).rejects.toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'payments_status_ck',
    });
    await expect(insertPayment(100, 'pending', randomUUID())).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    await expect(insertCheckout('other-store', stores.b)).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
    await insertCheckout('first');
    await expect(insertCheckout('second')).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });

  it.each([
    'DELETE FROM payments',
    'DELETE FROM provider_checkouts',
    'UPDATE payments SET amount_cents = 1',
    'UPDATE provider_checkouts SET order_id = order_id',
  ])('does not let the application run: %s', async (sql) => {
    await expect(database.query('florize_app', sql)).rejects.toMatchObject({
      code: INSUFFICIENT_PRIVILEGE,
    });
  });

  it('matches the Prisma schema', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toBeDefined();
  });
});
