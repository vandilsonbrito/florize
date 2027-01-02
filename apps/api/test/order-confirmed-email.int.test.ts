import { createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email, EmailSender } from '../src/notifications/email-sender.js';
import { OrderConfirmedEmailTask } from '../src/notifications/order-confirmed-email.task.js';
import { ConfirmOrder } from '../src/orders/application/confirm-order.js';
import { ENV, type Env } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { createLogger } from '../src/shared/logging/logger.js';
import { OutboxRunner } from '../src/shared/outbox/outbox-runner.js';
import { OutboxRepository } from '../src/shared/outbox/outbox.repository.js';
import { startMailpit, type TestMailpit } from './mailpit.js';
import { orderEmailsOf } from './order-email-api.js';
import { NOW, OrdersApi } from './orders-api.js';
import { killProcesses, startProcess } from './processes.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const TYPE = 'order.confirmed_email';
const BUYER = 'rafael@exemplo.com';
const LINK = /http:\/\/localhost:3000\/pedido\/([\w-]{43})/;

interface Task {
  processed_at: Date | null;
  dead_at: Date | null;
  available_at: Date;
  attempts: number;
}

describe('the e-mail of a confirmed order', () => {
  let shop: OrdersApi;
  let mailpit: TestMailpit;
  let server: Server | undefined;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    [shop, mailpit] = await Promise.all([OrdersApi.start(), startMailpit()]);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
    await mailpit.clear();
  });

  afterEach(() => {
    killProcesses();
    sockets.splice(0).forEach((socket) => socket.destroy());
    server?.close();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await Promise.all([shop?.api.stop(), mailpit?.stop()]);
  });

  const confirm = (id: string) =>
    shop.api.app.app.get(ConfirmOrder, { strict: false }).execute(shop.stores.a, id);

  async function buy(): Promise<string> {
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    return order!.id;
  }

  async function buyPaid(): Promise<string> {
    const id = await buy();
    await confirm(id);
    return id;
  }

  const tasks = () =>
    shop.query<Task & Record<string, unknown>>('SELECT * FROM outbox_messages WHERE type = $1', [
      TYPE,
    ]);

  function createTask(send: EmailSender['send'] = async () => {}) {
    const sender = { send: vi.fn<EmailSender['send']>(send) };
    const env = shop.api.app.app.get<Env>(ENV);
    const task = new OrderConfirmedEmailTask(env, orderEmailsOf(shop), sender);
    const sent = () => sender.send.mock.calls.map(([email]: [Email]) => email);
    return { task, sent };
  }

  /** The runner of the worker, with only this task, and the time of the test. */
  function createRunner(task: OrderConfirmedEmailTask) {
    const app = shop.api.app.app;
    const logger = createLogger('worker', { write: () => {} });
    return new OutboxRunner(app.get(DatabaseService), app.get(OutboxRepository), logger, {
      handlers: { [TYPE]: task },
      maxAttempts: 3,
      retryBaseSeconds: 30,
      clock: () => new Date(),
    });
  }

  const startWorker = (smtpUrl: string, env: Record<string, string> = {}) =>
    startProcess('dist/worker.js', {
      DATABASE_URL: shop.api.database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: 'http://localhost:3000',
      SMTP_URL: smtpUrl,
      EMAIL_FROM: 'nao-responda@florize.local',
      ...env,
    });

  /** The tasks were made with the clock of the test: the worker has the real one. */
  const makeDue = () =>
    shop.query(
      `UPDATE outbox_messages SET available_at = now() - interval '1 hour' WHERE type = $1`,
      [TYPE],
    );

  /** A server that refuses the recipient, and names it in the error, as real ones do. */
  async function refusingServer(): Promise<string> {
    server = createServer((socket) => {
      sockets.push(socket);
      socket.write('220 test\r\n');
      socket.on('data', (data) => {
        const refused = data.toString().startsWith('RCPT');
        socket.write(refused ? `550 5.1.1 <${BUYER}> unknown user\r\n` : '250 ok\r\n');
      });
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    return `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it('ACOM-26 ACOM-27 the worker sends one message, only to the buyer, with a link that opens', async () => {
    await buyPaid();
    await makeDue();

    startWorker(mailpit.smtpUrl);

    await vi.waitFor(async () => expect((await tasks())[0]!.processed_at).not.toBeNull(), {
      timeout: 10_000,
      interval: 100,
    });
    const [email, ...others] = await mailpit.emails();
    expect(others).toEqual([]);
    expect(email).toMatchObject({ to: [BUYER], subject: 'Pedido 1001 confirmado na Loja A' });
    expect(email!.text).toContain('2 × Buquê');
    expect(email!.text).not.toContain('Célia');
    const token = LINK.exec(email!.text)![1];
    expect((await shop.api.send('GET', `/order-links/${token}`)).status).toBe(200);
  });

  it('ACOM-26 schedules one e-mail for 50 confirmations at once', async () => {
    const id = await buy();

    await Promise.all(Array.from({ length: 50 }, () => confirm(id)));

    expect(await tasks()).toMatchObject([
      { tenant_id: shop.stores.a, record_id: id, available_at: NOW },
    ]);
  });

  it('ACOM-26 schedules nothing when the confirmation is not saved', async () => {
    const id = await buy();
    await shop.query('TRUNCATE payments, provider_checkouts');

    await expect(confirm(id)).rejects.toMatchObject({ code: 'ORDER_EXPIRED' });

    expect(await tasks()).toEqual([]);
  });

  it('ACOM-26 does not confirm the order when the e-mail cannot be scheduled', async () => {
    const id = await buy();
    await shop.query(`CREATE FUNCTION refuse_task() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$`);
    await shop.query(`CREATE TRIGGER refuse BEFORE INSERT ON outbox_messages
      FOR EACH ROW EXECUTE FUNCTION refuse_task()`);

    try {
      await expect(confirm(id)).rejects.toThrow('refused by the test');
    } finally {
      await shop.query('DROP FUNCTION refuse_task CASCADE');
    }

    expect(await shop.query('SELECT status FROM orders')).toEqual([{ status: 'pending_payment' }]);
  });

  it('ACOM-28 keeps the token out of the task, and makes it again when it sends', async () => {
    const id = await buyPaid();
    const { task, sent } = createTask();

    await task.run({ recordId: id, tenantId: shop.stores.a });

    const token = LINK.exec(sent()[0]!.text)![1]!;
    expect(JSON.stringify(await tasks())).not.toContain(token);
  });

  it('ACOM-29 ends without sending for a cancelled order', async () => {
    await buyPaid();
    await shop.query(`UPDATE orders SET status = 'cancelled', holds_capacity = false`);
    const { task, sent } = createTask();

    await createRunner(task).runBatch();

    expect(sent()).toEqual([]);
    expect((await tasks())[0]!.processed_at).not.toBeNull();
  });

  it('ACOM-30 keeps the order and waits longer after each failure', async () => {
    await buyPaid();
    const { task } = createTask(async () => {
      throw new Error('the server is out');
    });
    const runner = createRunner(task);
    const waits = [];

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await runner.runBatch();
      const [task] = await tasks();
      waits.push(task!.available_at.getTime() - Date.now());
      vi.setSystemTime(task!.available_at);
    }

    expect(waits).toEqual([30_000, 60_000]);
    expect(await shop.query('SELECT status FROM orders')).toEqual([{ status: 'confirmed' }]);
  });

  it('ACOM-32 sends nothing more for a task that is done', async () => {
    await buyPaid();
    const { task, sent } = createTask();
    const runner = createRunner(task);

    await runner.runBatch();
    vi.setSystemTime(new Date(NOW.getTime() + 60 * 60 * 1_000));
    await runner.runBatch();

    expect(sent()).toHaveLength(1);
  });

  it('ACOM-31 ACOM-28 ACOM-38 gives up with the id of the task, without the address or the token', async () => {
    const id = await buyPaid();
    const { task, sent } = createTask();
    await task.run({ recordId: id, tenantId: shop.stores.a });
    const token = LINK.exec(sent()[0]!.text)![1]!;
    await makeDue();

    const worker = startWorker(await refusingServer(), { OUTBOX_MAX_ATTEMPTS: '1' });

    const gaveUp = await worker.waitForLog('task gave up');
    const [stored] = await tasks();
    expect(gaveUp).toMatchObject({ level: 'error', taskId: stored!.id });
    // The code of the error stays, which tells what happened.
    expect(await worker.waitForLog('task failed')).toMatchObject({ err: { code: 'EENVELOPE' } });
    expect(worker.output()).not.toContain(BUYER);
    expect(worker.output()).not.toContain(token);
    await vi.waitFor(async () => expect((await tasks())[0]!.dead_at).not.toBeNull());
    expect(await shop.query('SELECT status FROM orders')).toEqual([{ status: 'confirmed' }]);
    expect((await shop.api.send('GET', `/order-links/${token}`)).status).toBe(200);
  });
});
