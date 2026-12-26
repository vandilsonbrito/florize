import { randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { checkSchemaDrift, migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { createTwoStores, expectIsolated, type TwoStores } from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const EXCLUSION_VIOLATION = '23P01';

describe('table of the delivery areas', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
    stores = await createTwoStores(service);
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'TRUNCATE delivery_zones');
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

  async function createArea(changes: object = {}, tenantId = stores.a): Promise<void> {
    const row = {
      tenant_id: tenantId,
      id: randomUUID(),
      name: 'Batel',
      cep_start: 80420000,
      cep_end: 80440999,
      fee_cents: 1800,
      ...changes,
    };
    const columns = Object.keys(row);
    await asStore(
      tenantId,
      `INSERT INTO delivery_zones (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
      Object.values(row),
    );
  }

  const refusal = (code: string, constraint: string) => ({ code, constraint });

  it('AREA-08 refuses two ranges of a store that cross while both are on', async () => {
    await createArea();

    for (const [cep_start, cep_end] of [
      [80440999, 80450999],
      [80400000, 80420000],
      [80430000, 80430999],
      [80000000, 89999999],
    ]) {
      await expect(createArea({ cep_start, cep_end }), String(cep_start)).rejects.toMatchObject(
        refusal(EXCLUSION_VIOLATION, 'delivery_zones_no_overlap'),
      );
    }
  });

  it('AREA-10 accepts a range that starts right after the end of another', async () => {
    await createArea();

    await createArea({ cep_start: 80441000, cep_end: 80450999 });
    await createArea({ cep_start: 80400000, cep_end: 80419999 });
  });

  it('AREA-11 accepts a range that crosses one turned off, or while turned off', async () => {
    await createArea({ is_active: false });

    await createArea();
    await createArea({ is_active: false });
  });

  it('AREA-38 accepts the same range in two stores', async () => {
    await createArea({}, stores.a);
    await createArea({}, stores.b);
  });

  it('AREA-48 accepts a range of one CEP, and AREA-13 refuses one that ends before it starts', async () => {
    await createArea({ cep_start: 80420000, cep_end: 80420000 });
    await createArea({ cep_start: 0, cep_end: 0 });
    await createArea({ cep_start: 99999999, cep_end: 99999999 });

    for (const [cep_start, cep_end] of [
      [2, 1],
      [-1, 1],
      [90000000, 100000000],
    ]) {
      await expect(createArea({ cep_start, cep_end })).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'delivery_zones_range_ck'),
      );
    }
  });

  it('AREA-15 keeps a fee from zero to 99999 cents', async () => {
    await createArea({ fee_cents: 0, is_active: false });
    await createArea({ fee_cents: 99999, is_active: false });

    for (const fee_cents of [-1, 100000]) {
      await expect(createArea({ fee_cents, is_active: false })).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'delivery_zones_fee_ck'),
      );
    }
  });

  it('AREA-60 keeps a name of 1 to 60 characters', async () => {
    await createArea({ name: 'ã'.repeat(60), is_active: false });

    for (const name of ['', 'a'.repeat(61)]) {
      await expect(createArea({ name, is_active: false })).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'delivery_zones_name_ck'),
      );
    }
  });

  it('AREA-37 separates the areas of two stores', async () => {
    await expectIsolated(service, stores, 'delivery_zones', ({ client, tenantId }) =>
      client.deliveryZone.create({
        data: { tenantId, name: 'Batel', cepStart: 1, cepEnd: 2, feeCents: 0 },
      }),
    );
  });

  it.each([
    'DELETE FROM delivery_zones',
    'UPDATE delivery_zones SET id = uuidv7()',
    'UPDATE delivery_zones SET created_at = now()',
  ])('AREA-64 does not let the application run: %s', async (sql) => {
    await expect(asStore(stores.a, sql)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });

  it('AREA-33 a new store offers pickup, and the application may turn it off', async () => {
    const rows = await database.query<{ is_pickup_enabled: boolean }>(
      'florize_app',
      'UPDATE tenants SET is_pickup_enabled = NOT is_pickup_enabled WHERE id = $1 RETURNING is_pickup_enabled',
      [stores.a],
    );

    expect(rows).toEqual([{ is_pickup_enabled: false }]);
  });

  it('matches the Prisma schema', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toBeDefined();
  });
});
