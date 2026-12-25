import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getViolatedConstraint } from '../src/shared/database/database-errors.js';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import {
  DatabaseService,
  type TenantTransaction,
  type Transaction,
} from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import {
  createTestTables,
  createTwoStores,
  expectIsolated,
  type TwoStores,
} from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const REFUSED_BY_THE_POLICY = 'row-level security policy for table "test_items"';

interface Item {
  id: string;
  name: string;
}

describe('isolation between stores', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;
  let itemOfA: string;
  let itemOfB: string;

  const connect = () =>
    new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    await createTestTables(database);
    service = connect();
    stores = await createTwoStores(service);
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'TRUNCATE test_items, test_notes');
    itemOfA = await service.withTenant(stores.a, (tx) => createItem(tx, 'rosas de A'));
    itemOfB = await service.withTenant(stores.b, (tx) => createItem(tx, 'rosas de B'));
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  // No query below filters by store, on purpose: what is being proved is the protection of the
  // database when a filter is forgotten.
  async function createItem({ client, tenantId }: TenantTransaction, name: string) {
    const [item] = await client.$queryRaw<Item[]>`
      INSERT INTO test_items (tenant_id, name) VALUES (${tenantId}::uuid, ${name}) RETURNING id`;
    return item!.id;
  }

  const createNote = ({ client, tenantId }: TenantTransaction, itemId: string) =>
    client.$executeRaw`
      INSERT INTO test_notes (tenant_id, item_id) VALUES (${tenantId}::uuid, ${itemId}::uuid)`;

  async function readNames({ client }: Transaction) {
    const items = await client.$queryRaw<Item[]>`SELECT name FROM test_items ORDER BY id`;
    return items.map(({ name }) => name);
  }

  async function readConnection({ client }: Transaction) {
    const [row] = await client.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
    return row!.pid;
  }

  const readNamesAndConnection = async (tx: Transaction) => ({
    names: await readNames(tx),
    connection: await readConnection(tx),
  });

  it('AUTH-38 shows no rows without a store, even in a connection that served one', async () => {
    const inStore = await service.withTenant(stores.a, readNamesAndConnection);
    const inNoStore = await service.inTransaction(readNamesAndConnection);

    expect(inStore.names).toEqual(['rosas de A']);
    expect(inNoStore).toEqual({ names: [], connection: inStore.connection });
    expect(await readNames(service)).toEqual([]);
  });

  it('AUTH-38 shows no rows in a connection that never had a store', async () => {
    const other = connect();
    try {
      expect(await readNames(other)).toEqual([]);
    } finally {
      await other.onApplicationShutdown();
    }
  });

  it('AUTH-39 shows each store only its own rows, in the same connection', async () => {
    const inA = await service.withTenant(stores.a, readNamesAndConnection);
    const inB = await service.withTenant(stores.b, readNamesAndConnection);

    expect(inA.names).toEqual(['rosas de A']);
    expect(inB).toEqual({ names: ['rosas de B'], connection: inA.connection });
  });

  it('AUTH-39 keeps 50 simultaneous transactions of two stores apart', async () => {
    const storesByConnection = new Map<number, Set<string>>();

    await Promise.all(
      // Not one of each in turn: then a connection could always get the same store.
      Array.from({ length: 50 }, (_, index) => (index % 3 ? stores.a : stores.b)).map((store) =>
        service.withTenant(store, async (tx) => {
          const own = store === stores.a ? 'rosas de A' : 'rosas de B';
          await createItem(tx, own);
          expect(new Set(await readNames(tx))).toEqual(new Set([own]));

          const connection = await readConnection(tx);
          const served = storesByConnection.get(connection) ?? new Set();
          storesByConnection.set(connection, served.add(store));
        }),
      ),
    );

    // They ran side by side, and connections went from one store to the other.
    expect(storesByConnection.size).toBeGreaterThan(1);
    expect([...storesByConnection.values()].some((served) => served.size === 2)).toBe(true);
    expect(await service.withTenant(stores.a, readNames)).toHaveLength(1 + 33);
    expect(await service.withTenant(stores.b, readNames)).toHaveLength(1 + 17);
  });

  it('AUTH-40 refuses a new row of another store', async () => {
    // Without RETURNING, which also applies the rule for reading and would hide a wrong WITH CHECK.
    const write = service.withTenant(
      stores.a,
      ({ client }) => client.$executeRaw`
        INSERT INTO test_items (tenant_id, name) VALUES (${stores.b}::uuid, 'de A')`,
    );

    await expect(write).rejects.toThrow(REFUSED_BY_THE_POLICY);
    expect(await service.withTenant(stores.b, readNames)).toEqual(['rosas de B']);
  });

  it('AUTH-40 refuses to hand a row to another store', async () => {
    const write = service.withTenant(
      stores.a,
      ({ client }) => client.$executeRaw`UPDATE test_items SET tenant_id = ${stores.b}::uuid`,
    );

    await expect(write).rejects.toThrow(REFUSED_BY_THE_POLICY);
    expect(await service.withTenant(stores.a, readNames)).toEqual(['rosas de A']);
  });

  it('AUTH-40 does not change or delete the rows of another store', async () => {
    await service.withTenant(stores.a, async ({ client }) => {
      expect(
        await client.$executeRaw`UPDATE test_items SET name = 'x' WHERE id = ${itemOfB}::uuid`,
      ).toBe(0);
      expect(await client.$executeRaw`DELETE FROM test_items WHERE id = ${itemOfB}::uuid`).toBe(0);
      // Without any condition, only the row of the store itself.
      expect(await client.$executeRaw`UPDATE test_items SET name = 'lírios'`).toBe(1);
      expect(await client.$executeRaw`DELETE FROM test_items`).toBe(1);
    });

    expect(await service.withTenant(stores.b, readNames)).toEqual(['rosas de B']);
  });

  it('AUTH-41 refuses a row that points to a row of another store', async () => {
    await service.withTenant(stores.a, (tx) => createNote(tx, itemOfA));

    const error: unknown = await service
      .withTenant(stores.a, (tx) => createNote(tx, itemOfB))
      .catch((reason: unknown) => reason);

    expect(getViolatedConstraint(error)).toBe('test_notes_item_fkey');
  });

  it('AUTH-45 uses in the worker the store of the task', async () => {
    // As the outbox: without row-level security, because it is read before the store is known.
    await database.query(
      'florize_migrator',
      `CREATE TABLE test_tasks (tenant_id uuid NOT NULL);
       GRANT SELECT, INSERT ON test_tasks TO florize_app`,
    );
    const env = loadTestEnv({ DATABASE_URL: database.url('florize_app') });
    // What run-worker.ts starts.
    const worker = await NestFactory.createApplicationContext(DatabaseModule.forRoot(env), {
      logger: false,
    });
    try {
      const { client } = worker.get(DatabaseService);
      await client.$executeRaw`
        INSERT INTO test_tasks VALUES (${stores.b}::uuid), (${stores.a}::uuid)`;

      const seen = [];
      const tasks = await client.$queryRaw<{ tenant_id: string }[]>`SELECT * FROM test_tasks`;
      for (const task of tasks) {
        seen.push(await worker.get(DatabaseService).withTenant(task.tenant_id, readNames));
      }

      expect(seen).toEqual([['rosas de B'], ['rosas de A']]);
    } finally {
      await worker.close();
    }
  });

  describe('expectIsolated', () => {
    it('accepts the tables with the policy', async () => {
      const items = { [stores.a]: itemOfA, [stores.b]: itemOfB };

      await expectIsolated(service, stores, 'test_items', (tx) => createItem(tx, 'lírios'));
      await expectIsolated(service, stores, 'test_notes', (tx) =>
        createNote(tx, items[tx.tenantId]!),
      );
    });

    it.each([
      ['no row-level security', ''],
      [
        'a policy that shows every row',
        `ALTER TABLE test_unsafe ENABLE ROW LEVEL SECURITY;
         CREATE POLICY open ON test_unsafe
           USING (true)
           WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)`,
      ],
      [
        'a policy that accepts any new row',
        `ALTER TABLE test_unsafe ENABLE ROW LEVEL SECURITY;
         CREATE POLICY half ON test_unsafe
           USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
           WITH CHECK (true)`,
      ],
    ])('refuses a table with %s', async (_case, protection) => {
      await database.query(
        'florize_migrator',
        `DROP TABLE IF EXISTS test_unsafe;
         CREATE TABLE test_unsafe (tenant_id uuid NOT NULL);
         GRANT SELECT, INSERT ON test_unsafe TO florize_app;
         ${protection}`,
      );

      const check = expectIsolated(
        service,
        stores,
        'test_unsafe',
        ({ client, tenantId }) =>
          client.$executeRaw`INSERT INTO test_unsafe VALUES (${tenantId}::uuid)`,
      );

      await expect(check).rejects.toMatchObject({ name: 'AssertionError' });
    });
  });
});
