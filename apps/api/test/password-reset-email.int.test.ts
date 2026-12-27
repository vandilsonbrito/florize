import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AccountsService, hashPassword, PasswordResetsService } from '../src/identity/index.js';
import type { Email, EmailSender } from '../src/notifications/email-sender.js';
import { PasswordResetEmailTask } from '../src/notifications/password-reset-email.task.js';
import { ENV, type Env } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { startMailpit, type TestMailpit } from './mailpit.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { killProcesses, startProcess } from './processes.js';
import { loadTestEnv, TEST_LINK_TOKEN_SECRET } from './test-env.js';

const HOUR = 60 * 60 * 1_000;
const EMAIL = 'marina@example.com';
const WEB = 'http://localhost:3000';
const LINK = /http:\/\/localhost:3000\/recuperar-senha\/([\w-]{43})/;

describe('password reset e-mail', () => {
  let database: TestDatabase;
  let mailpit: TestMailpit;
  let api: TestApp;
  let service: DatabaseService;
  let resets: PasswordResetsService;
  let requests = 0;

  beforeAll(async () => {
    [database, mailpit] = await Promise.all([startPostgres(), startMailpit()]);
    await migrate(database.url('florize_migrator'));
    api = await startHttpApp(
      AppModule.forRoot(loadTestEnv({ DATABASE_URL: database.url('florize_app') })),
    );
    service = api.app.get(DatabaseService);
    resets = api.app.get(PasswordResetsService);
    const passwordHash = await hashPassword('girassol amarelo');
    const account = { name: 'Marina Lopes', email: EMAIL, passwordHash };
    await service.inTransaction((tx) => api.app.get(AccountsService).create(tx, account));
  });

  beforeEach(async () => {
    await database.query('florize_app', 'DELETE FROM password_reset_tokens');
    await database.query('florize_migrator', 'DELETE FROM outbox_messages');
    await mailpit.clear();
  });

  afterEach(() => {
    killProcesses();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await api?.app.close();
    await Promise.all([database?.stop(), mailpit?.stop()]);
  });

  /** The id of the new link, which is what the task receives. */
  async function requestLink(): Promise<string> {
    requests += 1;
    await resets.request({ email: EMAIL, ip: `203.0.113.${requests}` });
    return (await service.client.passwordResetToken.findFirstOrThrow()).id;
  }

  function createTask(send: EmailSender['send'] = async () => {}) {
    const sender = { send: vi.fn(send) };
    return { sender, task: new PasswordResetEmailTask(api.app.get<Env>(ENV), resets, sender) };
  }

  const readState = async () => ({
    tokens: await service.client.passwordResetToken.findMany(),
    tasks: await service.client.outboxMessage.findMany(),
  });
  const run = (task: PasswordResetEmailTask, recordId: string) =>
    task.run({ recordId, tenantId: null });

  it('TEAM-58 the worker sends a link that the api accepts', async () => {
    await requestLink();

    startProcess('dist/worker.js', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: WEB,
      SMTP_URL: mailpit.smtpUrl,
      EMAIL_FROM: 'nao-responda@florize.local',
    });

    const email = await vi.waitFor(
      async () => {
        const [first] = await mailpit.emails();
        expect(first).toBeDefined();
        return first!;
      },
      { timeout: 10_000, interval: 100 },
    );
    expect(email).toMatchObject({ to: [EMAIL], subject: 'Crie uma senha nova no Florize' });
    expect(email.text).toContain('O link vale por 1 hora e só funciona uma vez.');
    const token = LINK.exec(email.text)![1];
    const opened = await fetch(`${api.url}/api/v1/password-reset-links/${token}`);
    expect(opened.status).toBe(204);
  });

  it('TEAM-06 sends the same link when it runs twice, and changes nothing', async () => {
    const id = await requestLink();
    const before = await readState();
    const { sender, task } = createTask();

    await run(task, id);
    await run(task, id);

    const [first, second] = sender.send.mock.calls.map(([email]: [Email]) => email);
    expect(first!.text).toMatch(LINK);
    expect(second).toEqual(first);
    expect(await readState()).toEqual(before);
  });

  it('TEAM-15 ends without sending for a used, expired or replaced link', async () => {
    const { sender, task } = createTask();
    const replaced = await requestLink();
    const used = await requestLink();
    await run(task, replaced);
    await database.query('florize_app', 'DELETE FROM password_reset_tokens');
    await run(task, used);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - HOUR });
    const expired = await requestLink();
    vi.useRealTimers();
    await run(task, expired);

    expect(sender.send).not.toHaveBeenCalled();
  });

  it('TEAM-14 holds no transaction while it sends', async () => {
    const id = await requestLink();
    let open: unknown[] | undefined;
    const { task } = createTask(async () => {
      open = await database.query(
        'florize_app',
        `SELECT state FROM pg_stat_activity
         WHERE usename = 'florize_app' AND state LIKE 'idle in transaction%'`,
      );
    });

    await run(task, id);

    expect(open).toEqual([]);
  });
});
