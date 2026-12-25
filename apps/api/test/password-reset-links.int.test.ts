import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import {
  AccountsService,
  hashPassword,
  PasswordResetsService,
  SessionsService,
  SignInService,
} from '../src/identity/index.js';
import { verifyPassword } from '../src/identity/password-hash.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv, TEST_LINK_TOKEN_SECRET } from './test-env.js';

const HOUR = 60 * 60 * 1_000;
const EMAIL = 'marina@example.com';
const OLD_PASSWORD = 'girassol amarelo';
const NEW_PASSWORD = 'margarida branca';
const CLEARED_COOKIE = /^__Host-florize_session=; .*Max-Age=0$/;

describe('/password-reset-links/:token', () => {
  let database: TestDatabase;
  let api: TestApp;
  let service: DatabaseService;
  let userId: string;
  let oldHash: string;
  let tests = 0;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    api = await startHttpApp(
      AppModule.forRoot(loadTestEnv({ DATABASE_URL: database.url('florize_app') })),
    );
    service = api.app.get(DatabaseService);
    oldHash = await hashPassword(OLD_PASSWORD);
    const account = { name: 'Marina Lopes', email: EMAIL, passwordHash: oldHash };
    ({ id: userId } = await service.inTransaction((tx) =>
      api.app.get(AccountsService).create(tx, account),
    ));
  });

  beforeEach(async () => {
    tests += 1;
    await database.query('florize_app', 'DELETE FROM sessions');
    await database.query('florize_app', 'DELETE FROM password_reset_tokens');
    await database.query('florize_app', 'UPDATE users SET password_hash = $1', [oldHash]);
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

  /** Asks for a link as the person does, and gives its token as the e-mail would. */
  async function requestToken(): Promise<string> {
    await api.app.get(PasswordResetsService).request({ email: EMAIL, ip: `203.0.113.${tests}-` });
    const { id } = await service.client.passwordResetToken.findFirstOrThrow();
    return createLinkToken(TEST_LINK_TOKEN_SECRET, 'password_reset', id);
  }

  const open = (token: string) => fetch(`${api.url}/api/v1/password-reset-links/${token}`);
  const submit = (token: string, password: string = NEW_PASSWORD) =>
    fetch(`${api.url}/api/v1/password-reset-links/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
      body: JSON.stringify({ password }),
    });
  const readHash = async () =>
    (await service.client.user.findUniqueOrThrow({ where: { id: userId } })).passwordHash;
  const countSessions = () => service.client.session.count();

  async function signIn(): Promise<string> {
    const { token } = await api.app
      .get(SignInService)
      .signIn({ email: EMAIL, password: OLD_PASSWORD, ip: '198.51.100.1' });
    return `__Host-florize_session=${token}`;
  }

  it('TEAM-58 is valid until one second before 1 hour, and not at the exact instant', async () => {
    const start = new Date('2027-01-10T12:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const token = await requestToken();

    vi.setSystemTime(start.getTime() + HOUR - 1_000);
    expect((await open(token)).status).toBe(204);

    vi.setSystemTime(start.getTime() + HOUR);
    expect((await open(token)).status).toBe(404);
    expect((await submit(token)).status).toBe(404);
    expect(await readHash()).toBe(oldHash);
  });

  it('TEAM-68 opening the link ten times does not use it', async () => {
    const token = await requestToken();

    for (let index = 0; index < 10; index += 1) expect((await open(token)).status).toBe(204);

    expect((await submit(token)).status).toBe(204);
  });

  it('TEAM-64 changes the password, ends every session and removes the cookie', async () => {
    const cookies = [await signIn(), await signIn()];
    const token = await requestToken();

    const response = await submit(token);

    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toMatch(CLEARED_COOKIE);
    expect(await verifyPassword(NEW_PASSWORD, await readHash())).toBe(true);
    for (const cookie of cookies) {
      const me = await fetch(`${api.url}/api/v1/me`, { headers: { Cookie: cookie } });
      expect(me.status).toBe(401);
    }
  });

  it('TEAM-64 leaves no session opened with the old password, even one being opened', async () => {
    const token = await requestToken();
    const signingIn = new Client({ connectionString: database.url('florize_app') });
    await signingIn.connect();
    try {
      await signingIn.query('BEGIN');
      // What the sign in does: it locks the account and then writes the session.
      await signingIn.query('SELECT 1 FROM users FOR SHARE');
      await signingIn.query(
        `INSERT INTO sessions (user_id, token_hash, created_at, last_used_at, expires_at)
         VALUES ($1, sha256('other'), now(), now(), now() + interval '1 day')`,
        [userId],
      );
      const changed = submit(token);
      await vi.waitFor(async () => {
        const waiting = await database.query(
          'florize_app',
          'SELECT 1 FROM pg_locks WHERE NOT granted',
        );
        expect(waiting).toHaveLength(1);
      });
      await signingIn.query('COMMIT');

      expect((await changed).status).toBe(204);
    } finally {
      await signingIn.end();
    }

    expect(await countSessions()).toBe(0);
  });

  it('TEAM-65 lets only one of two passwords sent at the same time in, 20 times', async () => {
    const passwords = ['primeira senha nova', 'segunda senha nova'];
    for (let round = 0; round < 20; round += 1) {
      const token = await requestToken();
      tests += 1;

      const statuses = await Promise.all(
        passwords.map(async (password) => (await submit(token, password)).status),
      );

      expect([...statuses].sort(), `round ${round}`).toEqual([204, 404]);
      const winner = passwords[statuses.indexOf(204)]!;
      expect(await verifyPassword(winner, await readHash()), `round ${round}`).toBe(true);
    }
  });

  it('TEAM-61 answers the same 404 to a used, expired, replaced, changed or invitation link', async () => {
    const used = await requestToken();
    await submit(used);
    const replaced = await requestToken();
    const current = await requestToken();
    const { id } = await service.client.passwordResetToken.findFirstOrThrow();
    const invitation = createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', id);
    const changed = `${current.slice(0, -1)}${current.endsWith('A') ? 'B' : 'A'}`;
    const now = new Date();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(now.getTime() - 2 * HOUR) });
    const expired = await requestToken();
    vi.useRealTimers();

    const answers = [];
    for (const token of [used, replaced, current, invitation, changed, expired, 'nothing']) {
      for (const response of [await open(token), await submit(token)]) {
        answers.push({ status: response.status, body: await response.text() });
      }
    }

    // `current` was replaced by the expired one, so no link of the list is good.
    const notFound = { status: 404, body: answers[0]!.body };
    expect(answers).toEqual(answers.map(() => notFound));
    expect(JSON.parse(notFound.body)).toMatchObject({ code: 'NOT_FOUND' });
  });

  it.each(['curta', 'a'.repeat(129), ''])(
    'TEAM-62 refuses the password "%s" and keeps the link',
    async (password) => {
      const token = await requestToken();

      const response = await submit(token, password);

      expect(response.status).toBe(422);
      expect((await open(token)).status).toBe(204);
      expect(await readHash()).toBe(oldHash);
    },
  );

  it('TEAM-70 writes in the log the pattern of the route, and not the link or the password', async () => {
    const token = await requestToken();

    await open(token);
    await submit(token);
    await api.waitForLog(({ method, msg }) => method === 'POST' && msg === 'request completed');

    expect(api.rawLogs()).toContain('/api/v1/password-reset-links/:token');
    expect(api.rawLogs()).not.toContain(token);
    expect(api.rawLogs()).not.toContain(NEW_PASSWORD);
  });

  const logIn = async (ip: string, password: string, email: string = EMAIL) => {
    const response = await fetch(`${api.url}/api/v1/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        // Written by the reverse proxy in front of the api.
        'X-Forwarded-For': ip,
      },
      body: JSON.stringify({ email, password }),
    });
    return response.status;
  };
  /** Five wrong passwords, and the sixth attempt, even with the right one, is refused. */
  async function block(ip: string, email: string = EMAIL): Promise<void> {
    for (let index = 0; index < 5; index += 1) {
      expect(await logIn(ip, 'senha errada qualquer', email)).toBe(401);
    }
    expect(await logIn(ip, OLD_PASSWORD, email)).toBe(429);
  }

  it('TEAM-90 lets the person in at once after a new password', async () => {
    const [first, second] = [`198.18.${tests}.1`, `198.18.${tests}.2`];
    await block(first);
    await block(second);
    const token = await requestToken();

    expect((await submit(token)).status).toBe(204);

    expect(await logIn(first, NEW_PASSWORD)).toBe(204);
    expect(await logIn(second, NEW_PASSWORD)).toBe(204);
  });

  it('TEAM-90 keeps the errors when the link or the password is refused', async () => {
    const ip = `198.18.${tests}.1`;
    await block(ip);
    const token = await requestToken();

    expect((await submit(token, 'curta')).status).toBe(422);
    expect((await submit(`${token}x`)).status).toBe(404);

    expect(await logIn(ip, OLD_PASSWORD)).toBe(429);
  });

  it('TEAM-90 keeps the errors of other e-mails, also of one that ends the same', async () => {
    const ip = `198.18.${tests}.1`;
    const others = [`ana${EMAIL}`, EMAIL.slice(1)];
    for (const email of others) await block(ip, email);

    await submit(await requestToken());

    for (const email of others) expect(await logIn(ip, OLD_PASSWORD, email)).toBe(429);
  });

  it('TEAM-64 keeps the sessions of other accounts', async () => {
    const other = await service.client.user.upsert({
      where: { email: 'bruna@example.com' },
      create: { name: 'Bruna Alves', email: 'bruna@example.com', passwordHash: oldHash },
      update: {},
      select: { id: true },
    });
    await service.inTransaction((tx) => api.app.get(SessionsService).open(tx, other.id));

    expect((await submit(await requestToken())).status).toBe(204);

    expect(await service.client.session.findMany({ select: { userId: true } })).toEqual([
      { userId: other.id },
    ]);
  });

  it('TEAM-64 does not fail once the new password is saved', async () => {
    const token = await requestToken();
    // What could be read after the change must have been read inside it.
    vi.spyOn(api.app.get(AccountsService), 'findContacts').mockRejectedValue(
      new Error('no database'),
    );

    expect((await submit(token)).status).toBe(204);
  });
});
