import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/shared/config/env.js';
import { getViolatedConstraint } from '../src/shared/database/database-errors.js';
import { DatabaseService, type Transaction } from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const STORE_A = '0197a1b2-0000-7000-8000-00000000000a';
const STORE_B = '0197a1b2-0000-7000-8000-00000000000b';
const NOBODY = '0197a1b2-0000-7000-8000-000000000000';

describe('transactions', () => {
  let database: TestDatabase;
  let service: DatabaseService;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    await database.query(
      'florize_migrator',
      `CREATE TABLE test_ranges (
         range int4range,
         CONSTRAINT test_ranges_no_overlap EXCLUDE USING gist (range WITH &&)
       );
       GRANT INSERT ON test_ranges TO florize_app`,
    );
    service = new DatabaseService(loadEnv({ DATABASE_URL: database.url('florize_app') }));
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  /** The connection in use and the store that the row-level security policies see in it. */
  async function readContext({ client }: Transaction) {
    const [context] = await client.$queryRaw<{ connection: number; store: string | null }[]>`
      SELECT pg_backend_pid() AS connection, current_setting('app.tenant_id', true) AS store`;
    return context;
  }

  it('AUTH-38 tells the database which store it is, only until the end of the transaction', async () => {
    const before = await readContext(service);
    const inA = await service.withTenant(STORE_A, readContext);
    const inB = await service.withTenant(STORE_B, readContext);
    const inNoStore = await service.inTransaction(readContext);
    const after = await readContext(service);

    expect([inA, inB].map((context) => context?.store)).toEqual([STORE_A, STORE_B]);
    expect(inNoStore?.store).toBe('');
    expect(after?.store).toBe('');
    // The same connection served them all, so nothing was left in it from one to the next.
    const connections = [before, inA, inB, inNoStore, after].map((context) => context?.connection);
    expect(new Set(connections).size).toBe(1);
  });

  it('AUTH-38 gives the work the store and returns what the work returns', async () => {
    const result = await service.withTenant(STORE_A, async (tx) => ({ store: tx.tenantId }));

    expect(result).toEqual({ store: STORE_A });
  });

  it.each([
    ['withTenant', (work: (tx: Transaction) => Promise<void>) => service.withTenant(STORE_A, work)],
    ['inTransaction', (work: (tx: Transaction) => Promise<void>) => service.inTransaction(work)],
  ])('AUTH-10 undoes everything when the work fails: %s', async (name, run) => {
    const slug = `undone-${name.toLowerCase()}`;
    const failure = new Error('the work failed');

    const result = run(async ({ client }) => {
      await client.tenant.create({ data: { name: 'Casa das Flores', slug } });
      expect(await client.tenant.count({ where: { slug } })).toBe(1);
      throw failure;
    });

    await expect(result).rejects.toBe(failure);
    expect(await service.client.tenant.count({ where: { slug } })).toBe(0);
  });

  describe('getViolatedConstraint', () => {
    const USER = { name: 'Ana', email: 'ana@example.com', passwordHash: 'hash' };

    const createSession = () => {
      const now = new Date();
      const times = { createdAt: now, lastUsedAt: now, expiresAt: now };
      const data = { userId: NOBODY, tokenHash: Buffer.alloc(32), ...times };
      return service.client.session.create({ data });
    };

    it.each<[string, string, () => Promise<unknown>]>([
      ['a unique key', 'users_email_key', () => service.client.user.create({ data: USER })],
      [
        'a unique key, in manual SQL',
        'users_email_key',
        () => service.client.$executeRaw`
          INSERT INTO users (name, email, password_hash) VALUES ('Ana', ${USER.email}, 'hash')`,
      ],
      ['a foreign key', 'sessions_user_id_fkey', createSession],
      [
        'a check',
        'users_email_ck',
        () => service.client.user.create({ data: { ...USER, email: 'ANA@example.com' } }),
      ],
      [
        'a check, in manual SQL',
        'tenants_slug_ck',
        () => service.client.$executeRaw`INSERT INTO tenants (name, slug) VALUES ('Loja', 'a b')`,
      ],
      [
        'an exclusion',
        'test_ranges_no_overlap',
        () => service.client.$executeRaw`INSERT INTO test_ranges VALUES ('[1,5)'), ('[2,3)')`,
      ],
    ])('AUTH-09 names the constraint of %s', async (_case, constraint, violate) => {
      await service.client.user.upsert({ where: { email: USER.email }, create: USER, update: {} });

      const error: unknown = await violate().then(
        () => undefined,
        (reason: unknown) => reason,
      );

      expect(error).toBeInstanceOf(Error);
      expect(getViolatedConstraint(error)).toBe(constraint);
    });

    it('names nothing for any other error', async () => {
      const refused: unknown = await service.client.$executeRaw`DELETE FROM tenants`.then(
        () => undefined,
        (reason: unknown) => reason,
      );

      expect(refused).toBeInstanceOf(Error);
      for (const error of [refused, new Error('violates unique constraint "x"'), 'text', null]) {
        expect(getViolatedConstraint(error)).toBeUndefined();
      }
    });
  });
});
