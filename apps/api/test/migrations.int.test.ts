import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrate, withExtraMigration } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const INSUFFICIENT_PRIVILEGE = '42501';

describe('migrations', () => {
  let database: TestDatabase;

  beforeEach(async () => {
    database = await startPostgres();
  });

  afterEach(async () => {
    await database?.stop();
  });

  it('FUND-22 refuses to let the application role create, alter or drop a table', async () => {
    await migrate(database.url('florize_migrator'));
    await database.query('florize_migrator', 'CREATE TABLE sample (id int)');

    for (const sql of [
      'CREATE TABLE created_by_app (id int)',
      'CREATE TEMPORARY TABLE created_by_app (id int)',
      'ALTER TABLE sample ADD COLUMN added_by_app int',
      'DROP TABLE sample',
    ]) {
      await expect(database.query('florize_app', sql), sql).rejects.toMatchObject({
        code: INSUFFICIENT_PRIVILEGE,
      });
    }

    const columns = await database.query(
      'florize_migrator',
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_name IN ('sample', 'created_by_app')`,
    );
    expect(columns).toEqual([{ table_name: 'sample', column_name: 'id' }]);
  });

  it('FUND-23 gives the application role access to a new table by migration alone', async () => {
    const extra = await withExtraMigration(
      '99990101000000_new_table',
      `CREATE TABLE sample (id int);
       GRANT SELECT, INSERT ON sample TO florize_app;`,
    );
    try {
      await migrate(database.url('florize_migrator'), extra.configPath);
    } finally {
      await extra.remove();
    }

    await database.query('florize_app', 'INSERT INTO sample VALUES (7)');
    expect(await database.query('florize_app', 'SELECT id FROM sample')).toEqual([{ id: 7 }]);
    await expect(database.query('florize_app', 'DELETE FROM sample')).rejects.toMatchObject({
      code: INSUFFICIENT_PRIVILEGE,
    });
  });

  it('FUND-132 applies each migration once when two commands run at the same time', async () => {
    // The pause keeps the first command inside its migration while the second one starts.
    const extra = await withExtraMigration(
      '99990101000000_slow',
      `SELECT pg_sleep(3);
       CREATE TABLE applied (at timestamptz);
       INSERT INTO applied VALUES (now());`,
    );
    const url = database.url('florize_migrator');
    try {
      await Promise.all([migrate(url, extra.configPath), migrate(url, extra.configPath)]);
    } finally {
      await extra.remove();
    }

    expect(await database.query('florize_migrator', 'SELECT 1 FROM applied')).toHaveLength(1);
    const applied = await database.query(
      'florize_migrator',
      `SELECT migration_name, applied_steps_count, finished_at IS NOT NULL AS finished
       FROM _prisma_migrations ORDER BY migration_name`,
    );
    expect(applied).toEqual([
      {
        migration_name: '20261224000000_schema_permissions',
        applied_steps_count: 1,
        finished: true,
      },
      {
        migration_name: '20261225000000_identity_and_tenants',
        applied_steps_count: 1,
        finished: true,
      },
      {
        migration_name: '20261226000000_store_settings',
        applied_steps_count: 1,
        finished: true,
      },
      {
        migration_name: '20261226000100_outbox_and_team',
        applied_steps_count: 1,
        finished: true,
      },
      { migration_name: '20261227000000_products', applied_steps_count: 1, finished: true },
      { migration_name: '20261228000000_schedule', applied_steps_count: 1, finished: true },
      { migration_name: '20261229000000_delivery_areas', applied_steps_count: 1, finished: true },
      { migration_name: '20261230000000_orders', applied_steps_count: 1, finished: true },
      { migration_name: '20261231000000_payments', applied_steps_count: 1, finished: true },
      { migration_name: '20270101000000_order_version', applied_steps_count: 1, finished: true },
      { migration_name: '20270102000000_store_brand', applied_steps_count: 1, finished: true },
      { migration_name: '99990101000000_slow', applied_steps_count: 1, finished: true },
    ]);
  });
});
