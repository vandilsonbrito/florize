import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const SCRIPT = fileURLToPath(new URL('../scripts/check-rls.ts', import.meta.url));
const EXCEPTIONS = [
  'memberships',
  'invitations',
  'provider_checkouts',
  'outbox_messages',
  'order_links',
];

describe('check-rls', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
  });

  afterAll(async () => {
    await database?.stop();
  });

  beforeEach(async () => {
    await database.query(
      'florize_migrator',
      `DO $$
       DECLARE name text;
       BEGIN
         FOR name IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
         LOOP
           EXECUTE format('DROP TABLE IF EXISTS %I CASCADE', name);
         END LOOP;
       END $$;
       DROP SCHEMA IF EXISTS sales CASCADE;
       CREATE SCHEMA sales`,
    );
  });

  function checkRls() {
    const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], {
      encoding: 'utf8',
      env: { ...process.env, MIGRATION_DATABASE_URL: database.url('florize_migrator') },
    });
    return { status, stdout, stderr };
  }

  async function createTable(name: string, ...protections: string[]) {
    await database.query('florize_migrator', `CREATE TABLE ${name} (tenant_id uuid)`);
    for (const protection of protections) {
      await database.query('florize_migrator', `ALTER TABLE ${name} ${protection}`);
    }
  }

  it('FUND-25 fails and names the tenant table without row-level security', async () => {
    await createTable('protected', 'ENABLE ROW LEVEL SECURITY', 'FORCE ROW LEVEL SECURITY');
    await createTable('without_rls');
    await createTable('forced_but_not_enabled', 'FORCE ROW LEVEL SECURITY');

    const result = checkRls();

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      'Tenant tables without enabled and forced row-level security:\n' +
        '- forced_but_not_enabled\n' +
        '- without_rls\n',
    );
  });

  it('FUND-25 names a partitioned tenant table without row-level security', async () => {
    await database.query(
      'florize_migrator',
      'CREATE TABLE partitioned (tenant_id uuid) PARTITION BY HASH (tenant_id)',
    );

    const result = checkRls();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('- partitioned\n');
  });

  it('FUND-25 names a tenant table of another schema, even with the name of an exception', async () => {
    await createTable('sales.protected', 'ENABLE ROW LEVEL SECURITY', 'FORCE ROW LEVEL SECURITY');
    await createTable('sales.orders');
    await createTable('sales.memberships');
    await createTable('orders');

    const result = checkRls();

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      'Tenant tables without enabled and forced row-level security:\n' +
        '- orders\n' +
        '- sales.memberships\n' +
        '- sales.orders\n',
    );
  });

  it('FUND-25 accepts the five exceptions and tables without tenant_id', async () => {
    for (const name of EXCEPTIONS) await createTable(name);
    await database.query('florize_migrator', 'CREATE TABLE plans (id uuid)');

    expect(checkRls()).toEqual({
      status: 0,
      stdout: 'Every tenant table has row-level security enabled and forced.\n',
      stderr: '',
    });
  });

  it('FUND-26 fails and names the tenant table with row-level security but without FORCE', async () => {
    await createTable('protected', 'ENABLE ROW LEVEL SECURITY', 'FORCE ROW LEVEL SECURITY');
    await createTable('not_forced', 'ENABLE ROW LEVEL SECURITY');

    const result = checkRls();

    expect(result.status).toBe(1);
    expect(result.stderr).toBe(
      'Tenant tables without enabled and forced row-level security:\n- not_forced\n',
    );
  });

  it('FUND-26 names a tenant table of another schema without FORCE', async () => {
    await createTable('sales.orders', 'ENABLE ROW LEVEL SECURITY');

    const result = checkRls();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('- sales.orders\n');
  });

  it('FUND-26 accepts the five exceptions without FORCE', async () => {
    for (const name of EXCEPTIONS) await createTable(name, 'ENABLE ROW LEVEL SECURITY');

    expect(checkRls().status).toBe(0);
  });
});
