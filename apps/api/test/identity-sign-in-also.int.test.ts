import { Module } from '@nestjs/common';
import { Client } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import {
  AccountsService,
  hashPassword,
  IdentityModule,
  SessionsService,
  SignInService,
} from '../src/identity/index.js';
import { DatabaseService, type Transaction } from '../src/shared/database/database.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

const EMAIL = 'andre@example.com';
const PASSWORD = 'girassol amarelo';

describe('sign in together with another change', () => {
  let database: TestDatabase;
  let api: TestApp;
  let service: DatabaseService;
  let signInService: SignInService;
  let userId: string;
  let passwordHash: string;
  let tests = 0;
  let ip: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    const env = loadTestEnv({ DATABASE_URL: database.url('florize_app') });

    @Module({ imports: [AppModule.forRoot(env), IdentityModule] })
    class TestModule {}

    api = await startHttpApp(TestModule);
    service = api.app.get(DatabaseService);
    signInService = api.app.get(SignInService);

    passwordHash = await hashPassword(PASSWORD);
    const account = { name: 'André Lima', email: EMAIL, passwordHash };
    ({ id: userId } = await service.inTransaction((tx) =>
      api.app.get(AccountsService).create(tx, account),
    ));
  });

  beforeEach(async () => {
    tests += 1;
    ip = `203.0.113.${tests}`;
    await database.query('florize_app', 'DELETE FROM sessions');
    await database.query('florize_app', 'UPDATE users SET password_hash = $1', [passwordHash]);
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  const attempt = (password = PASSWORD) => ({ email: EMAIL, password, ip });
  const countSessions = () => service.client.session.count();

  it('TEAM-38 runs the change in the transaction that opens the session', async () => {
    const alsoDo = vi.fn(async (tx: Transaction, id: string) => {
      // Not committed yet: only this transaction sees the change.
      await tx.client.user.update({ where: { id }, data: { passwordHash: 'changed' } });
    });

    const result = await signInService.signIn(attempt(), alsoDo);

    expect(alsoDo).toHaveBeenCalledWith(expect.anything(), userId);
    expect(Object.keys(result)).toEqual(['token']);
    expect(result.token).toHaveLength(43);
    expect(await countSessions()).toBe(1);
  });

  it('TEAM-38 opens no session and keeps nothing when the change fails', async () => {
    const failure = new Error('the invitation is gone');

    const result = signInService.signIn(attempt(), async (tx, id) => {
      await tx.client.user.update({ where: { id }, data: { passwordHash: 'changed' } });
      throw failure;
    });

    await expect(result).rejects.toBe(failure);
    expect(await countSessions()).toBe(0);
    expect(await service.client.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({
      passwordHash,
    });
  });

  it('TEAM-38 keeps nothing of the change when the session cannot be opened', async () => {
    const failure = new Error('database gone');
    const open = vi.spyOn(api.app.get(SessionsService), 'open').mockRejectedValueOnce(failure);

    const result = signInService.signIn(attempt(), async (tx, id) => {
      await tx.client.user.update({ where: { id }, data: { passwordHash: 'changed' } });
    });

    await expect(result).rejects.toBe(failure);
    open.mockRestore();
    expect(await service.client.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({
      passwordHash,
    });
  });

  it('TEAM-39 does not run the change with a wrong password', async () => {
    const alsoDo = vi.fn();

    await expect(signInService.signIn(attempt('girassol vermelho'), alsoDo)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(alsoDo).not.toHaveBeenCalled();
  });

  it('TEAM-64 leaves no session opened with the old password, asked while it changes, 20 times', async () => {
    const newHash = await hashPassword('outra senha nova');
    const alsoDo = vi.fn();
    const other = new Client({ connectionString: database.url('florize_app') });
    await other.connect();
    try {
      for (let round = 0; round < 20; round += 1) {
        await other.query('BEGIN');
        // Not committed yet: the sign in still reads the old password, and accepts it.
        await other.query('UPDATE users SET password_hash = $1', [newHash]);
        const result = signInService.signIn({ ...attempt(), ip: `${ip}-${round}` }, alsoDo);
        const refused = expect(result, `round ${round}`).rejects.toMatchObject({
          code: 'INVALID_CREDENTIALS',
        });
        // It is waiting for the lock on the account: only now the change ends.
        await vi.waitFor(
          async () => {
            const waiting = await database.query(
              'florize_app',
              'SELECT 1 FROM pg_locks WHERE NOT granted',
            );
            expect(waiting).toHaveLength(1);
          },
          { timeout: 1_500, interval: 10 },
        );
        await other.query('COMMIT');
        await refused;
        expect(await countSessions(), `round ${round}`).toBe(0);
        await other.query('UPDATE users SET password_hash = $1', [passwordHash]);
      }
    } finally {
      await other.end();
    }

    expect(alsoDo).not.toHaveBeenCalled();
    expect(await countSessions()).toBe(0);
  });
});
