import { expect } from 'vitest';
import { Prisma } from '../src/generated/prisma/client.js';
import type {
  DatabaseService,
  TenantTransaction,
  Transaction,
} from '../src/shared/database/database.service.js';
import type { TestDatabase } from './postgres.js';

/*
 * Every table of a store needs a test that one store cannot reach the rows of another:
 *
 *   const stores = await createTwoStores(service);
 *   await expectIsolated(service, stores, 'products', (tx) => products.create(tx, { ... }));
 *
 * For the routes, create a row in `stores.b`, ask for it as `stores.a` and expect the 404.
 * `service` must connect as `florize_app`, the role of the application.
 */

export interface TwoStores {
  a: string;
  b: string;
}

export async function createTwoStores({ client }: DatabaseService): Promise<TwoStores> {
  const [a, b] = await client.tenant.createManyAndReturn({
    data: [
      { name: 'Loja A', slug: 'loja-a' },
      { name: 'Loja B', slug: 'loja-b' },
    ],
    select: { id: true },
  });
  return { a: a!.id, b: b!.id };
}

/**
 * Creates a row in each store and proves that the policy of the table separates them: each store
 * reads only its own row, no store reads nothing, and one store cannot write as another.
 */
export async function expectIsolated(
  service: DatabaseService,
  { a, b }: TwoStores,
  table: string,
  createRow: (tx: TenantTransaction) => Promise<unknown>,
): Promise<void> {
  await service.withTenant(a, createRow);
  await service.withTenant(b, createRow);

  // Without a filter: here only the database may separate the stores.
  const name = Prisma.raw(table);
  const readStores = ({ client }: Transaction) =>
    client.$queryRaw`SELECT DISTINCT tenant_id FROM ${name}`;
  expect(await service.withTenant(a, readStores)).toEqual([{ tenant_id: a }]);
  expect(await service.withTenant(b, readStores)).toEqual([{ tenant_id: b }]);
  expect(await service.inTransaction(readStores)).toEqual([]);

  const [rowOfB] = await service.withTenant(
    b,
    ({ client }) => client.$queryRaw<{ json: string }[]>`
      SELECT to_jsonb(t)::text AS json FROM ${name} t WHERE tenant_id = ${b}::uuid LIMIT 1`,
  );
  // Without RETURNING, which also applies the rule for reading and would hide a wrong WITH CHECK.
  const writeAsB = service.withTenant(
    a,
    ({ client }) => client.$executeRaw`
      INSERT INTO ${name}
      SELECT * FROM jsonb_populate_record(NULL::${name}, ${rowOfB!.json}::jsonb)`,
  );
  await expect(writeAsB).rejects.toThrow(`row-level security policy for table "${table}"`);
}

/** For what is tested before the first real table of a store: items, and notes about an item. */
export async function createTestTables(database: TestDatabase): Promise<void> {
  await database.query(
    'florize_migrator',
    `CREATE TABLE test_items (
       tenant_id uuid NOT NULL REFERENCES tenants (id),
       id uuid NOT NULL DEFAULT uuidv7(),
       name text NOT NULL,
       PRIMARY KEY (tenant_id, id)
     );
     CREATE TABLE test_notes (
       tenant_id uuid NOT NULL REFERENCES tenants (id),
       id uuid NOT NULL DEFAULT uuidv7(),
       item_id uuid NOT NULL,
       PRIMARY KEY (tenant_id, id),
       CONSTRAINT test_notes_item_fkey
         FOREIGN KEY (tenant_id, item_id) REFERENCES test_items (tenant_id, id)
     );
     ${isolate('test_items')}
     ${isolate('test_notes')}`,
  );
}

/** The protection that the migration of every table of a store has. */
function isolate(table: string): string {
  return `
    ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
    ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;
    CREATE POLICY tenant_isolation ON ${table}
      USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
      WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
    GRANT SELECT, INSERT, UPDATE, DELETE ON ${table} TO florize_app;`;
}
