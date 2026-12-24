import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POSTGRES_IMAGE, startPostgres, type TestDatabase } from './postgres.js';

describe('database roles', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await startPostgres();
    await database.query('florize_migrator', 'CREATE TABLE sample (id int)');
  });

  afterAll(async () => {
    await database?.stop();
  });

  it('FUND-18 runs the database tests on a real PostgreSQL, in the pinned version', async () => {
    const [row] = await database.query<{ server_version: string }>(
      'florize_app',
      'SHOW server_version',
    );

    expect(POSTGRES_IMAGE).toBe(`postgres:${row?.server_version}-alpine`);
  });

  it('FUND-21 gives the application role no superuser, BYPASSRLS or other special power', async () => {
    const rows = await database.query(
      'florize_app',
      `SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolreplication
       FROM pg_roles WHERE rolname = current_user`,
    );

    expect(rows).toEqual([
      {
        rolname: 'florize_app',
        rolsuper: false,
        rolbypassrls: false,
        rolcreaterole: false,
        rolcreatedb: false,
        rolreplication: false,
      },
    ]);
  });

  it('FUND-21 does not let the application role act as another role', async () => {
    const rows = await database.query(
      'florize_app',
      `SELECT rolname FROM pg_roles
       WHERE rolname <> current_user AND pg_has_role(current_user, oid, 'MEMBER')`,
    );

    expect(rows).toEqual([]);
  });

  it('FUND-21 makes the migration role, and not the application role, the owner', async () => {
    const rows = await database.query(
      'florize_app',
      `SELECT 'database' AS kind, pg_get_userbyid(datdba) AS owner
       FROM pg_database WHERE datname = current_database()
       UNION ALL
       SELECT 'table', pg_get_userbyid(relowner) FROM pg_class WHERE relname = 'sample'
       UNION ALL
       SELECT 'owned by the application', relname FROM pg_class
       WHERE relowner = 'florize_app'::regrole`,
    );

    expect(rows).toEqual([
      { kind: 'database', owner: 'florize_migrator' },
      { kind: 'table', owner: 'florize_migrator' },
    ]);
  });
});
