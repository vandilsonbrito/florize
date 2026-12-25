import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AccountRepository } from '../src/identity/account.repository.js';
import { AccountsService } from '../src/identity/accounts.service.js';
import { hashPassword, verifyPassword } from '../src/identity/password-hash.js';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const PASSWORD = 'girassol amarelo';

describe('accounts', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let accounts: AccountsService;
  let passwordHash: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadEnv({ DATABASE_URL: database.url('florize_app') }));
    accounts = new AccountsService(service, new AccountRepository());
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'DELETE FROM users');
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  const create = (email: string) =>
    service.inTransaction((tx) =>
      accounts.create(tx, { name: 'Marina Lopes', email, passwordHash }),
    );

  const readAccounts = () =>
    database.query<{ id: string; name: string; email: string; password_hash: string }>(
      'florize_app',
      'SELECT id, name, email, password_hash FROM users',
    );

  it('AUTH-08 stores the e-mail in lower case and without the spaces around it', async () => {
    const { id } = await create('  Marina.Lopes@Example.COM\t');

    const stored = { id, name: 'Marina Lopes', email: 'marina.lopes@example.com' };
    expect(await readAccounts()).toEqual([{ ...stored, password_hash: passwordHash }]);
  });

  it('AUTH-08 finds that an e-mail is taken, however it is typed', async () => {
    await create('marina@example.com');

    expect(await accounts.isEmailTaken('marina@example.com')).toBe(true);
    expect(await accounts.isEmailTaken(' MARINA@example.com ')).toBe(true);
    expect(await accounts.isEmailTaken('ana@example.com')).toBe(false);
  });

  it('AUTH-12 stores the password only as an Argon2id hash and never returns it', async () => {
    const created = await create('marina@example.com');
    const [stored] = await readAccounts();

    expect(stored?.password_hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(PASSWORD, stored?.password_hash ?? '')).toBe(true);
    expect(JSON.stringify(stored)).not.toContain(PASSWORD);

    expect(created).toEqual({ id: expect.stringMatching(UUID) });
    expect(await accounts.findName(created.id)).toBe('Marina Lopes');
  });

  it('AUTH-10 creates nothing when the transaction fails afterwards', async () => {
    const failure = new Error('the store was not created');

    const result = service.inTransaction(async (tx) => {
      await accounts.create(tx, {
        name: 'Marina Lopes',
        email: 'marina@example.com',
        passwordHash,
      });
      throw failure;
    });

    await expect(result).rejects.toBe(failure);
    expect(await readAccounts()).toEqual([]);
  });
});
