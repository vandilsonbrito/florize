import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AccountRepository } from '../src/identity/account.repository.js';
import { AccountsService } from '../src/identity/accounts.service.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

const NOBODY = '0197a1b2-0000-7000-8000-000000000000';

describe('accounts found by e-mail and by id', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let accounts: AccountsService;
  let ids: string[];

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
    accounts = new AccountsService(service, new AccountRepository());

    const data = Array.from({ length: 101 }, (_, index) => ({
      name: `Pessoa ${index}`,
      email: `pessoa-${index}@example.com`,
      passwordHash: 'secret-hash',
    }));
    const created = await service.client.user.createManyAndReturn({ data, select: { id: true } });
    ids = created.map(({ id }) => id);
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  it('TEAM-21 finds the account of an e-mail however it was typed', async () => {
    expect(await accounts.findIdByEmail('  Pessoa-7@Example.COM ')).toBe(ids[7]);
    expect(await accounts.findIdByEmail('ninguem@example.com')).toBeNull();
  });

  it('TEAM-16 reads name and e-mail of 100 accounts in one query', async () => {
    const queries = vi.spyOn(pg.Client.prototype, 'query');

    const contacts = await accounts.findContacts(ids.slice(0, 100));

    expect(queries).toHaveBeenCalledTimes(1);
    queries.mockRestore();
    expect(contacts).toHaveLength(100);
    // Only these three fields: never the hash of the password.
    expect(contacts).toContainEqual({
      id: ids[7],
      name: 'Pessoa 7',
      email: 'pessoa-7@example.com',
    });
    expect(contacts.map(({ id }) => id).sort()).toEqual(ids.slice(0, 100).sort());
  });

  it('TEAM-16 leaves out an id that has no account', async () => {
    expect(await accounts.findContacts([NOBODY])).toEqual([]);
    expect(await accounts.findContacts([])).toEqual([]);
  });
});
