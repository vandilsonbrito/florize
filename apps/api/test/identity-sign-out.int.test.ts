import { Module } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { IdentityModule, SessionsService } from '../src/identity/index.js';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const USER = { id: '0197a1b2-0000-7000-8000-000000000001', name: 'Marina Lopes' };
const REMOVED_COOKIE = '__Host-florize_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';

describe('DELETE /session', () => {
  let database: TestDatabase;
  let api: TestApp;
  let sessions: SessionsService;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    await database.query(
      'florize_migrator',
      `INSERT INTO users (id, name, email, password_hash)
       VALUES ('${USER.id}', '${USER.name}', 'marina@example.com', 'unused')`,
    );
    const env = loadEnv({ DATABASE_URL: database.url('florize_app') });

    @Module({ imports: [AppModule.forRoot(env), IdentityModule] })
    class TestModule {}

    api = await startHttpApp(TestModule);
    sessions = api.app.get(SessionsService);
  });

  beforeEach(async () => {
    await database.query('florize_app', 'DELETE FROM sessions');
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  async function openSession(): Promise<string> {
    const service = api.app.get(DatabaseService);
    return (await service.inTransaction((tx) => sessions.open(tx, USER.id))).token;
  }

  async function signOut(token?: string) {
    const response = await fetch(`${api.url}/api/v1/session`, {
      method: 'DELETE',
      headers: {
        Origin: 'http://localhost:3000',
        ...(token !== undefined && { Cookie: `__Host-florize_session=${token}` }),
      },
    });
    const cookie = response.headers.get('set-cookie');
    return { status: response.status, body: await response.text(), cookie };
  }

  const countSessions = async () =>
    (await database.query('florize_app', 'SELECT 1 FROM sessions')).length;

  it('AUTH-28 deletes the session and removes the cookie', async () => {
    const token = await openSession();

    expect(await signOut(token)).toEqual({ status: 204, body: '', cookie: REMOVED_COOKIE });
    expect(await countSessions()).toBe(0);
  });

  it('AUTH-29 no longer accepts the token after the sign out', async () => {
    const token = await openSession();
    expect(await sessions.resolve(token)).toEqual({ user: USER });

    await signOut(token);

    expect(await sessions.resolve(token)).toBeNull();
  });

  it('AUTH-30 keeps the session of the same person on another device', async () => {
    const [phone, computer] = [await openSession(), await openSession()];

    await signOut(phone);

    expect(await sessions.resolve(computer)).toEqual({ user: USER });
    expect(await countSessions()).toBe(1);
  });

  it('AUTH-28 answers the same without a session, and ends no other', async () => {
    const token = await openSession();
    await signOut(token);
    await openSession();

    for (const useless of [undefined, '', 'unknown', token]) {
      expect(await signOut(useless)).toEqual({ status: 204, body: '', cookie: REMOVED_COOKIE });
    }
    expect(await countSessions()).toBe(1);
  });
});
