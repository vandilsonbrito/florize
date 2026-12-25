import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AccountsService, hashPassword } from '../src/identity/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { createLinkToken, hashLinkToken } from '../src/shared/links/link-token.js';
import { OutboxService } from '../src/shared/outbox/outbox.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv, TEST_LINK_TOKEN_SECRET } from './test-env.js';

const HOUR = 60 * 60 * 1_000;
const EMAIL = 'marina@example.com';
const UNKNOWN_EMAIL = 'ninguem@example.com';

describe('POST /password-resets', () => {
  let database: TestDatabase;
  let api: TestApp;
  let service: DatabaseService;
  let userId: string;
  let tests = 0;
  /** Another one in each test, so that the requests of a test do not count in the next. */
  let ip: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    api = await startHttpApp(
      AppModule.forRoot(loadTestEnv({ DATABASE_URL: database.url('florize_app') })),
    );
    service = api.app.get(DatabaseService);
    const passwordHash = await hashPassword('girassol amarelo');
    const account = { name: 'Marina Lopes', email: EMAIL, passwordHash };
    // Without any store: the link is for the account, not for a store.
    ({ id: userId } = await service.inTransaction((tx) =>
      api.app.get(AccountsService).create(tx, account),
    ));
  });

  beforeEach(async () => {
    tests += 1;
    ip = `203.0.113.${tests}`;
    await database.query('florize_app', 'DELETE FROM password_reset_tokens');
    await database.query('florize_migrator', 'DELETE FROM outbox_messages');
    api.clearLogs();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  async function request(email: unknown = EMAIL, from = ip) {
    const response = await fetch(`${api.url}/api/v1/password-resets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        // Written by the reverse proxy in front of the api.
        'X-Forwarded-For': from,
      },
      body: JSON.stringify({ email }),
    });
    const headers = Object.fromEntries(response.headers);
    delete headers['x-correlation-id'];
    delete headers.date;
    return { status: response.status, headers, body: await response.text() };
  }

  const readTokens = () => service.client.passwordResetToken.findMany();
  const readTasks = () => service.client.outboxMessage.findMany();

  /** What the log says of the last request, without what changes from one request to another. */
  async function readRequestLog() {
    await api.waitForLog(({ msg }) => msg === 'request completed');
    const records = api
      .logs()
      .map((record) => ({ ...record, time: 0, correlationId: 0, responseTime: 0, durationMs: 0 }));
    api.clearLogs();
    return records;
  }

  it('TEAM-57 TEAM-59 answers the same with and without an account, and adds a task only for it', async () => {
    const unknown = await request(UNKNOWN_EMAIL);
    const unknownLog = await readRequestLog();
    expect(await readTokens()).toEqual([]);
    expect(await readTasks()).toEqual([]);

    const known = await request();

    expect(known).toEqual(unknown);
    expect(await readRequestLog()).toEqual(unknownLog);
    expect(known).toMatchObject({ status: 204, body: '' });
    expect(await readTasks()).toHaveLength(1);
  });

  it('TEAM-01 TEAM-58 keeps the hash of a link of 1 hour, together with its e-mail task', async () => {
    const now = new Date('2027-01-10T12:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'], now });

    await request('  Marina@Example.COM ');

    const [token] = await readTokens();
    const link = createLinkToken(TEST_LINK_TOKEN_SECRET, 'password_reset', token!.id);
    expect(token).toMatchObject({ userId, createdAt: now });
    expect(token!.expiresAt).toEqual(new Date(now.getTime() + HOUR));
    expect(Buffer.from(token!.tokenHash)).toEqual(Buffer.from(hashLinkToken(link)));
    expect(await readTasks()).toMatchObject([
      { type: 'password_reset.email', recordId: token!.id, tenantId: null },
    ]);
  });

  it('TEAM-60 keeps one link per account, the last one', async () => {
    await request();
    const [first] = await readTokens();

    await request();

    const tokens = await readTokens();
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.id).not.toBe(first!.id);
    expect(tokens[0]!.tokenHash).not.toEqual(first!.tokenHash);
  });

  it('TEAM-60 keeps one link when five requests arrive together, 10 times', async () => {
    for (let round = 0; round < 10; round += 1) {
      const answers = await Promise.all(
        [1, 2, 3, 4, 5].map((host) => request(EMAIL, `198.51.${round}.${host}`)),
      );

      expect(answers.map(({ status }) => status)).toEqual([204, 204, 204, 204, 204]);
      expect(await readTokens(), `round ${round}`).toHaveLength(1);
    }
  });

  it('TEAM-02 undoes the link when the task cannot be saved', async () => {
    vi.spyOn(api.app.get(OutboxService), 'add').mockRejectedValue(new Error('no task'));

    expect((await request()).status).toBe(500);

    expect(await readTokens()).toEqual([]);
  });

  it('TEAM-63 refuses the sixth request of an hour, the same with and without an account', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-10T12:00:00.000Z') });
    for (let index = 0; index < 5; index += 1) {
      expect((await request()).status).toBe(204);
      expect((await request(UNKNOWN_EMAIL)).status).toBe(204);
    }
    const tasks = await readTasks();

    const known = await request('MARINA@example.com');
    const unknown = await request(UNKNOWN_EMAIL);

    expect(known).toEqual(unknown);
    expect(known.status).toBe(429);
    expect(known.headers['retry-after']).toBe('3600');
    expect(await readTasks()).toEqual(tasks);

    vi.setSystemTime(Date.now() + HOUR);
    expect((await request()).status).toBe(204);
  });

  it('TEAM-89 keeps accepting other e-mails and other addresses', async () => {
    for (let index = 0; index < 5; index += 1) await request();

    expect((await request()).status).toBe(429);
    expect((await request(UNKNOWN_EMAIL)).status).toBe(204);
    expect((await request(EMAIL, `192.0.2.${tests}`)).status).toBe(204);
  });

  it('TEAM-66 refuses a malformed e-mail and does not count it', async () => {
    for (const email of ['', 'marina', null]) {
      expect((await request(email)).status).toBe(422);
    }
    for (let index = 0; index < 6; index += 1) await request('marina@');

    expect((await request('marina@')).status).toBe(422);
    expect(await readTasks()).toEqual([]);
  });

  it('TEAM-70 writes neither the e-mail nor the link in the log', async () => {
    await request();
    await request(UNKNOWN_EMAIL);
    await api.waitForLog(({ msg }) => msg === 'request completed');
    const [token] = await readTokens();

    expect(api.rawLogs()).not.toContain(EMAIL);
    expect(api.rawLogs()).not.toContain(UNKNOWN_EMAIL);
    expect(api.rawLogs()).not.toContain(
      createLinkToken(TEST_LINK_TOKEN_SECRET, 'password_reset', token!.id),
    );
  });
});
