import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Module } from '@nestjs/common';
import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AccountsService, hashPassword, IdentityModule } from '../src/identity/index.js';
import type * as PasswordHash from '../src/identity/password-hash.js';
import { NO_ACCOUNT_HASH, verifyPassword } from '../src/identity/password-hash.js';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

// The real functions, only watched.
vi.mock('../src/identity/password-hash.js', async (importOriginal) => {
  const original = await importOriginal<typeof PasswordHash>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

const MINUTE = 60_000;
const NAME = 'Marina Lopes';
const EMAIL = 'marina@example.com';
const UNKNOWN_EMAIL = 'ninguem@example.com';
const PASSWORD = ' girassol amarelo ';
const WRONG_PASSWORD = 'girassol vermelho';
const COOKIE =
  /^__Host-florize_session=([\w-]{43}); Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/;
const INVALID_CREDENTIALS = { code: 'INVALID_CREDENTIALS', message: 'Not authenticated' };
const TOO_MANY_ATTEMPTS = { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' };

interface Attempt {
  email?: unknown;
  password?: unknown;
  ip?: string;
}

describe('POST /session', () => {
  let database: TestDatabase;
  let api: TestApp;
  let userId: string;
  let tests = 0;
  /** Another one in each test, so that the errors of a test do not count in the next. */
  let ip: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    const env = loadEnv({ DATABASE_URL: database.url('florize_app') });

    @Module({ imports: [AppModule.forRoot(env), IdentityModule] })
    class TestModule {}

    api = await startHttpApp(TestModule);

    const passwordHash = await hashPassword(PASSWORD);
    const account = { name: NAME, email: EMAIL, passwordHash };
    const accounts = api.app.get(AccountsService);
    ({ id: userId } = await api.app
      .get(DatabaseService)
      .inTransaction((tx) => accounts.create(tx, account)));
  });

  beforeEach(async () => {
    tests += 1;
    ip = `203.0.113.${tests}`;
    await database.query('florize_app', 'DELETE FROM sessions');
    vi.mocked(verifyPassword).mockClear();
    api.clearLogs();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  const post = (body: unknown, from = ip) =>
    fetch(`${api.url}/api/v1/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        // Written by the reverse proxy in front of the api.
        'X-Forwarded-For': from,
      },
      body: JSON.stringify(body),
    });

  /** Everything that the client can see, but for what changes in every answer. */
  async function signIn({ email = EMAIL, password = PASSWORD, ip: from }: Attempt = {}) {
    const response = await post({ email, password }, from);
    const headers = Object.fromEntries(response.headers);
    delete headers.date;
    delete headers['x-correlation-id'];
    const text = await response.text();
    return { status: response.status, headers, body: text && (JSON.parse(text) as unknown) };
  }

  async function failTimes(times: number, attempt: Attempt = {}) {
    for (let i = 0; i < times; i++) {
      const { status, body } = await signIn({ password: WRONG_PASSWORD, ...attempt });
      expect({ status, body }).toEqual({ status: 401, body: INVALID_CREDENTIALS });
    }
  }

  const readSessions = () =>
    database.query<{ user_id: string; token_hash: Buffer }>(
      'florize_app',
      'SELECT user_id, token_hash FROM sessions',
    );

  it('AUTH-15 AUTH-24 opens a session and sends its token only in the cookie', async () => {
    const { status, headers, body } = await signIn();

    expect({ status, body }).toEqual({ status: 204, body: '' });
    const token = COOKIE.exec(headers['set-cookie'] ?? '')?.[1] ?? '';
    expect(await readSessions()).toEqual([
      { user_id: userId, token_hash: createHash('sha256').update(token).digest() },
    ]);
  });

  it('AUTH-15 accepts the e-mail in capital letters and with spaces around it', async () => {
    expect((await signIn({ email: ' MARINA@Example.com ' })).status).toBe(204);
  });

  it('AUTH-16 answers the same to a wrong password and to an unknown e-mail', async () => {
    const wrongPassword = await signIn({ password: WRONG_PASSWORD });
    const unknownEmail = await signIn({ email: UNKNOWN_EMAIL });

    expect(wrongPassword).toMatchObject({ status: 401, body: INVALID_CREDENTIALS });
    expect(wrongPassword.headers).not.toHaveProperty('set-cookie');
    expect(unknownEmail).toEqual(wrongPassword);
    expect(await readSessions()).toEqual([]);
  });

  it('AUTH-16 checks the password also for an unknown e-mail, so that the time is the same', async () => {
    await signIn({ email: UNKNOWN_EMAIL });

    expect(vi.mocked(verifyPassword).mock.calls).toEqual([[PASSWORD, NO_ACCOUNT_HASH]]);
  });

  it('AUTH-16 refuses a password changed during the sign in', async () => {
    const readHash = async () =>
      (await database.query('florize_app', 'SELECT password_hash FROM users'))[0]?.password_hash;
    const oldHash: unknown = await readHash();
    const newHash = await hashPassword('girassol novo');
    const other = new Client({ connectionString: database.url('florize_app') });
    await other.connect();
    try {
      // Not committed yet: the sign in still reads the old password, and accepts it.
      await other.query('BEGIN');
      await other.query('UPDATE users SET password_hash = $1', [newHash]);
      const inProgress = signIn();
      await waitForLock(other);
      await other.query('COMMIT');

      expect(await inProgress).toMatchObject({ status: 401, body: INVALID_CREDENTIALS });
      expect(await vi.mocked(verifyPassword).mock.results[0]?.value).toBe(true);
      expect(await readSessions()).toEqual([]);
    } finally {
      await other.end();
      await database.query('florize_app', 'UPDATE users SET password_hash = $1', [oldHash]);
    }
  });

  it('AUTH-17 refuses even the right password after five errors', async () => {
    await failTimes(5);

    const refused = await signIn();

    expect(refused).toMatchObject({ status: 429, body: TOO_MANY_ATTEMPTS });
    expect(refused.headers).not.toHaveProperty('set-cookie');
    expect(await readSessions()).toEqual([]);
  });

  it('AUTH-17 checks only five of ten wrong passwords sent at the same time', async () => {
    const attempts = Array.from({ length: 10 }, () => signIn({ password: WRONG_PASSWORD }));

    const statuses = (await Promise.all(attempts)).map(({ status }) => status);

    expect(statuses.sort()).toEqual([...Array(5).fill(401), ...Array(5).fill(429)]);
    expect(verifyPassword).toHaveBeenCalledTimes(5);
  });

  it('AUTH-18 accepts the right password when the oldest error completes 15 minutes', async () => {
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    await failTimes(1);
    vi.setSystemTime(start + 5 * MINUTE);
    await failTimes(4);

    vi.setSystemTime(start + 15 * MINUTE - 1_000);
    expect((await signIn()).status).toBe(429);
    vi.setSystemTime(start + 15 * MINUTE);
    expect((await signIn()).status).toBe(204);
  });

  it('AUTH-19 tells in how many seconds to try again', async () => {
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    await failTimes(5);

    expect((await signIn()).headers['retry-after']).toBe('900');
    vi.setSystemTime(start + 5 * MINUTE);
    expect((await signIn()).headers['retry-after']).toBe('600');
  });

  it('AUTH-20 limits an unknown e-mail in the same way, with the same answers', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const attemptSixTimes = async (email: string) => {
      const answers = [];
      for (let i = 0; i < 6; i++) answers.push(await signIn({ email, password: WRONG_PASSWORD }));
      return answers;
    };

    const known = await attemptSixTimes(EMAIL);
    const unknown = await attemptSixTimes(UNKNOWN_EMAIL);

    expect(known.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401, 429]);
    expect(unknown).toEqual(known);
  });

  it('AUTH-70 limits neither the e-mail at another address nor another e-mail at this one', async () => {
    await failTimes(5);
    await failTimes(5, { email: UNKNOWN_EMAIL, ip: '198.51.100.1' });

    expect((await signIn({ ip: '198.51.100.1' })).status).toBe(204);
    await failTimes(1, { email: UNKNOWN_EMAIL });
    // The way of typing the e-mail does not make it another one.
    expect((await signIn({ email: ' MARINA@example.com' })).status).toBe(429);
  });

  it('AUTH-17 counts by the address that the proxy wrote, and not by one that the client sent', async () => {
    // The proxy adds the real address after whatever the client wrote in the header.
    for (let i = 1; i <= 5; i++) await failTimes(1, { ip: `198.51.100.${i}, ${ip}` });

    expect((await signIn({ ip: `198.51.100.6, ${ip}` })).status).toBe(429);
    expect((await signIn({ ip: `${ip}, 198.51.100.7` })).status).toBe(204);
  });

  it('AUTH-54 compares the password with the spaces around it', async () => {
    await failTimes(1, { password: PASSWORD.trim() });
    expect((await signIn()).status).toBe(204);
  });

  it.each([
    [{}, 'REQUIRED', 'REQUIRED'],
    [{ email: ' ', password: '' }, 'REQUIRED', 'REQUIRED'],
    [{ email: 'marina\0@example.com', password: '' }, 'INVALID_TEXT', 'REQUIRED'],
    [{ email: 'a'.repeat(255), password: 'a'.repeat(129) }, 'TOO_LONG', 'TOO_LONG'],
  ])(
    'AUTH-06 answers 422 to a field outside the limits (case %#)',
    async (body, email, password) => {
      const response = await post(body);

      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({
        fields: [
          { path: 'email', code: email },
          { path: 'password', code: password },
        ],
      });
    },
  );

  it('AUTH-60 checks the values at the limits like any other', async () => {
    // Each letter of this password has two forms, and the longer one has 256 characters.
    const password = 'ã'.repeat(128).normalize('NFD');

    await failTimes(1, { email: 'a'.repeat(254), password });
  });

  it('AUTH-57 records why the sign in was refused, with the correlation id', async () => {
    const reasons = [];
    for (const email of [EMAIL, UNKNOWN_EMAIL]) {
      for (let i = 0; i < 6; i++) {
        const response = await post({ email, password: WRONG_PASSWORD });
        const correlationId = response.headers.get('x-correlation-id');
        const record = await api.waitForLog(
          (log) => log.correlationId === correlationId && String(log.msg).startsWith('login'),
        );
        expect(record.level).toBe('warn');
        reasons.push(record.msg);
      }
    }

    const sixReasons = [
      ...Array(5).fill('login refused: invalid credentials'),
      'login refused: too many attempts',
    ];
    expect(reasons).toEqual([...sixReasons, ...sixReasons]);
  });

  it('AUTH-58 keeps the e-mail, the name, the password and the token out of the logs', async () => {
    const { headers } = await signIn();
    const token = COOKIE.exec(headers['set-cookie'] ?? '')?.[1];
    await failTimes(5);
    expect((await signIn()).status).toBe(429);
    await vi.waitFor(() =>
      expect(api.logs().filter(({ msg }) => msg === 'request completed')).toHaveLength(7),
    );

    expect(token).toHaveLength(43);
    for (const secret of [EMAIL, NAME, PASSWORD.trim(), WRONG_PASSWORD, token, ip, '$argon2id']) {
      expect(api.rawLogs()).not.toContain(secret);
    }
  });

  it('AUTH-56 answers 503 while the database is down, without counting an error', async () => {
    await database.shutDown();
    try {
      for (let i = 0; i < 6; i++) {
        expect(await signIn()).toMatchObject({
          status: 503,
          body: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
        });
      }
    } finally {
      await database.startAgain();
    }

    await vi.waitFor(async () => expect((await signIn()).status).toBe(204), {
      timeout: 20_000,
      interval: 200,
    });
  }, 60_000);
});

/** Waits until a statement is blocked by a lock. */
async function waitForLock(client: Client): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const { rows } = await client.query('SELECT 1 FROM pg_locks WHERE NOT granted');
    if (rows.length > 0) return;
    await sleep(10);
  }
  throw new Error('No statement waited for a lock');
}
