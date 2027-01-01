import { randomBytes, randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { checkSchemaDrift, migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { createTwoStores, expectIsolated, type TwoStores } from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

const refusal = (code: string, constraint: string) => ({ code, constraint });

describe('tables of the orders', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;
  /** One record of a date for each store, which its orders point to. */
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
    await database.query('florize_migrator', 'TRUNCATE orders, order_counters CASCADE');
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  /** Runs one statement as the application, inside the store. */
  async function asStore<Row extends QueryResultRow>(
    tenantId: string,
    sql: string,
    values: unknown[] = [],
  ): Promise<Row[]> {
    const client = new Client({ connectionString: database.url('florize_app') });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
      const { rows } = await client.query<Row>(sql, values);
      await client.query('COMMIT');
      return rows;
    } finally {
      await client.end();
    }
  }

  async function insert(tenantId: string, table: string, row: Record<string, unknown>) {
    const columns = Object.keys(row);
    await asStore(
      tenantId,
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
      Object.values(row),
    );
  }

  async function createSlot(tenantId: string): Promise<string> {
    const windowId = randomUUID();
    const id = randomUUID();
    const hours = { starts_at: '08:00', ends_at: '12:00', capacity_units: 10 };
    await insert(tenantId, 'schedule_windows', {
      tenant_id: tenantId,
      id: windowId,
      weekday: 6,
      ...hours,
    });
    await insert(tenantId, 'capacity_slots', {
      tenant_id: tenantId,
      id,
      window_id: windowId,
      slot_date: '2027-01-02',
      ...hours,
    });
    return id;
  }

  const delivery = {
    fulfillment_type: 'delivery',
    delivery_cep: 80420000,
    delivery_street: 'Rua Fictícia',
    delivery_number: '85',
    delivery_neighborhood: 'Batel',
    delivery_city: 'Curitiba',
  };

  async function createOrder(row: object = {}, tenantId = stores.a): Promise<string> {
    const id = randomUUID();
    await insert(tenantId, 'orders', {
      tenant_id: tenantId,
      id,
      slot_id: slots[tenantId],
      code: String(nextCode++),
      status: 'pending_payment',
      units: 2,
      holds_capacity: true,
      idempotency_key: randomUUID(),
      request_hash: randomBytes(32),
      items_total_cents: 30800,
      delivery_fee_cents: 1800,
      total_cents: 32600,
      buyer_name: 'Rafael Nogueira',
      buyer_email: 'rafael@exemplo.com',
      buyer_phone: '41900000142',
      recipient_name: 'Célia Nogueira',
      is_buyer_recipient: false,
      reservation_ends_at: new Date('2027-01-01T12:20:00Z'),
      ...delivery,
      ...row,
    });
    return id;
  }

  const pickup = {
    fulfillment_type: 'pickup',
    delivery_fee_cents: 0,
    total_cents: 30800,
    delivery_cep: null,
    delivery_street: null,
    delivery_number: null,
    delivery_neighborhood: null,
    delivery_city: null,
  };

  async function createProduct(tenantId: string): Promise<string> {
    const id = randomUUID();
    await insert(tenantId, 'products', {
      tenant_id: tenantId,
      id,
      name: 'Buquê',
      search_name: 'buque',
      price_cents: 15400,
      is_available: true,
    });
    return id;
  }

  const createItem = (row: object, tenantId = stores.a) =>
    insert(tenantId, 'order_items', {
      tenant_id: tenantId,
      id: randomUUID(),
      product_name: 'Buquê',
      unit_price_cents: 15400,
      quantity: 2,
      ...row,
    });

  it('CHEC-18 keeps the total equal to the items plus the fee', async () => {
    await createOrder();
    await createOrder(pickup);

    for (const wrong of [
      { total_cents: 32601 },
      { total_cents: 30800 },
      { items_total_cents: 0, total_cents: 1800 },
      { delivery_fee_cents: -1, total_cents: 30799 },
    ]) {
      await expect(createOrder(wrong), JSON.stringify(wrong)).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'orders_total_ck'),
      );
    }
  });

  it('CHEC-18 lets an expired order hold no places, and a waiting one always', async () => {
    await createOrder({ status: 'expired', holds_capacity: false });
    await createOrder({ status: 'cancelled', holds_capacity: true });
    await createOrder({ status: 'cancelled', holds_capacity: false });

    for (const wrong of [
      { status: 'expired', holds_capacity: true },
      { status: 'pending_payment', holds_capacity: false },
      { status: 'confirmed', holds_capacity: false },
    ]) {
      await expect(createOrder(wrong), JSON.stringify(wrong)).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'orders_capacity_ck'),
      );
    }
    await expect(createOrder({ status: 'paid' })).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'orders_status_ck'),
    );
    await expect(createOrder({ units: 0 })).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'orders_units_ck'),
    );
  });

  it('RN-12 keeps an address for a delivery, and none for a pickup', async () => {
    for (const wrong of [
      { delivery_cep: null },
      { delivery_street: null },
      { delivery_number: null },
      { delivery_neighborhood: null },
      { delivery_city: null },
      { ...pickup, delivery_cep: 80420000 },
      { ...pickup, delivery_street: 'Rua Fictícia' },
      { ...pickup, delivery_fee_cents: 1800, total_cents: 32600 },
    ]) {
      await expect(createOrder(wrong), JSON.stringify(wrong)).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'orders_fulfillment_ck'),
      );
    }
    await expect(createOrder({ recipient_name: null })).rejects.toMatchObject({ code: '23502' });
  });

  it('RN-15 keeps one order for each purchase key of a store', async () => {
    const idempotency_key = randomUUID();
    await createOrder({ idempotency_key });

    await expect(createOrder({ idempotency_key })).rejects.toMatchObject(
      refusal(UNIQUE_VIOLATION, 'orders_idempotency_key'),
    );
    await createOrder({ idempotency_key }, stores.b);
  });

  it('RNF-04 keeps the number of an order unique in the store', async () => {
    await createOrder({ code: '2000' });

    await expect(createOrder({ code: '2000' })).rejects.toMatchObject(
      refusal(UNIQUE_VIOLATION, 'orders_code_key'),
    );
    await createOrder({ code: '2000' }, stores.b);
  });

  it('RN-02 refuses an item without a whole quantity above zero', async () => {
    const order_id = await createOrder();
    const product_id = await createProduct(stores.a);

    await expect(createItem({ order_id, product_id, quantity: 0 })).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'order_items_quantity_ck'),
    );
    await expect(createItem({ order_id, product_id, unit_price_cents: 0 })).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'order_items_price_ck'),
    );
    await createItem({ order_id, product_id, message: null });
  });

  it('RN-01 refuses an order, an item or a link that points to another store', async () => {
    const order_id = await createOrder();
    const orderOfB = await createOrder({}, stores.b);
    const product_id = await createProduct(stores.a);
    const productOfB = await createProduct(stores.b);
    const foreignKey = { code: FOREIGN_KEY_VIOLATION };

    await expect(createOrder({ slot_id: slots[stores.b] })).rejects.toMatchObject(foreignKey);
    await expect(createItem({ order_id: orderOfB, product_id })).rejects.toMatchObject(foreignKey);
    await expect(createItem({ order_id, product_id: productOfB })).rejects.toMatchObject(
      foreignKey,
    );
    await expect(
      insert(stores.a, 'order_links', {
        token_hash: randomBytes(32),
        tenant_id: stores.a,
        order_id: orderOfB,
      }),
    ).rejects.toMatchObject(foreignKey);
  });

  it('RNF-04 finds the order of a link before the store is known, by a hash of 32 bytes', async () => {
    const order_id = await createOrder();
    const token_hash = randomBytes(32);
    const row = { token_hash, tenant_id: stores.a, order_id };
    await insert(stores.a, 'order_links', row);

    const found = await database.query(
      'florize_app',
      'SELECT tenant_id, order_id FROM order_links WHERE token_hash = $1',
      [token_hash],
    );

    expect(found).toEqual([{ tenant_id: stores.a, order_id }]);
    await expect(insert(stores.a, 'order_links', row)).rejects.toMatchObject(
      refusal(UNIQUE_VIOLATION, 'order_links_pkey'),
    );
    await expect(
      insert(stores.a, 'order_links', { ...row, token_hash: randomBytes(31) }),
    ).rejects.toMatchObject(refusal(CHECK_VIOLATION, 'order_links_token_hash_ck'));
  });

  it.each([
    'DELETE FROM orders',
    'DELETE FROM order_items',
    'DELETE FROM order_status_history',
    'DELETE FROM order_links',
    'UPDATE orders SET total_cents = 1',
    'UPDATE order_items SET unit_price_cents = 1',
    `UPDATE order_status_history SET to_status = 'confirmed'`,
    'UPDATE order_links SET order_id = order_id',
  ])('RN-11 does not let the application run: %s', async (sql) => {
    await expect(asStore(stores.a, sql)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });

  it('PEDI-50 starts an order at version 1, which the application raises, never to zero', async () => {
    const id = await createOrder();
    const setVersion = (value: string) =>
      asStore(stores.a, `UPDATE orders SET version = ${value} WHERE id = $1 RETURNING version`, [
        id,
      ]);

    expect(await setVersion('version + 1')).toEqual([{ version: 2 }]);
    await expect(setVersion('0')).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'orders_version_ck'),
    );
  });

  it('RN-01 does not let a store read or change the order of another', async () => {
    const orderOfB = await createOrder({}, stores.b);

    expect(await asStore(stores.a, 'SELECT id FROM orders')).toEqual([]);
    const changed = await asStore(
      stores.a,
      `UPDATE orders SET status = 'expired', holds_capacity = false WHERE id = $1 RETURNING id`,
      [orderOfB],
    );
    expect(changed).toEqual([]);
  });

  it('RN-01 separates the orders, items, history and numbers of two stores', async () => {
    const orders = { [stores.a]: await createOrder(), [stores.b]: await createOrder({}, stores.b) };
    const products = {
      [stores.a]: await createProduct(stores.a),
      [stores.b]: await createProduct(stores.b),
    };

    await expectIsolated(service, stores, 'order_items', ({ client, tenantId }) =>
      client.orderItem.create({
        data: {
          tenantId,
          orderId: orders[tenantId]!,
          productId: products[tenantId]!,
          productName: 'Buquê',
          unitPriceCents: 15400,
          quantity: 1,
        },
      }),
    );
    await expectIsolated(service, stores, 'order_status_history', ({ client, tenantId }) =>
      client.orderStatusHistory.create({
        data: { tenantId, orderId: orders[tenantId]!, toStatus: 'pending_payment' },
      }),
    );
    await expectIsolated(service, stores, 'order_counters', ({ client, tenantId }) =>
      client.orderCounter.create({ data: { tenantId, lastCode: 1001 } }),
    );
    await database.query('florize_migrator', 'TRUNCATE orders CASCADE');
    await expectIsolated(service, stores, 'orders', ({ client, tenantId }) =>
      client.order.create({
        data: {
          tenantId,
          slotId: slots[tenantId]!,
          code: '1001',
          status: 'pending_payment',
          units: 1,
          holdsCapacity: true,
          idempotencyKey: randomUUID(),
          requestHash: randomBytes(32),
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
      }),
    );
  });

  it('matches the Prisma schema', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toBeDefined();
  });
});
