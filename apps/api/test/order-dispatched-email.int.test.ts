import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email, EmailSender } from '../src/notifications/email-sender.js';
import { OrderDispatchedEmailTask } from '../src/notifications/order-dispatched-email.task.js';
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
import type { Person } from './store-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const TYPE = 'order.dispatched_email';
const BUYER = 'rafael@exemplo.com';
const LINK = /http:\/\/localhost:3000\/pedido\/([\w-]{43})/;

interface Task extends Record<string, unknown> {
  processed_at: Date | null;
  available_at: Date;
}

describe('the e-mail of an order that left for delivery', () => {
  let shop: OrdersApi;
  let mailpit: TestMailpit;
  let tiago: Person;

  beforeAll(async () => {
    [shop, mailpit] = await Promise.all([OrdersApi.start(), startMailpit()]);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    await shop.reset();
    await mailpit.clear();
    tiago = await shop.api.signUp('Tiago Reis', { tenantId: shop.stores.a, role: 'staff' });
  });

  afterEach(() => {
    killProcesses();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await Promise.all([shop?.api.stop(), mailpit?.stop()]);
  });

  const advance = (id: string, version: number, status: string) =>
    shop.api.send('POST', `/store/orders/${id}/status`, {
      cookie: tiago.cookie,
      body: { version, status },
    });

  /** A paid order, in its second version. */
  async function buy(purchase: object = shop.purchase()): Promise<string> {
    const answer = await shop.buy(purchase);
    expect(answer.status, answer.text).toBe(201);
    const [order] = await shop.query<{ id: string }>('SELECT id FROM orders');
    await shop.api.app.app.get(ConfirmOrder, { strict: false }).execute(shop.stores.a, order!.id);
    return order!.id;
  }

  /** Ready to leave, in its fourth version. */
  async function buyReady(purchase?: object): Promise<string> {
    const id = await buy(purchase);
    expect((await advance(id, 2, 'in_preparation')).status).toBe(200);
    expect((await advance(id, 3, 'ready')).status).toBe(200);
    return id;
  }

  async function dispatch(): Promise<string> {
    const id = await buyReady();
    expect((await advance(id, 4, 'out_for_delivery')).status).toBe(200);
    return id;
  }

  const tasks = () => shop.query<Task>('SELECT * FROM outbox_messages WHERE type = $1', [TYPE]);
  const readStatus = async () => (await shop.query('SELECT status FROM orders'))[0];

  /** The runner of the worker, with only this task, and the time of the test. */
  function createRunner(send: EmailSender['send']) {
    const app = shop.api.app.app;
    const sender = { send: vi.fn<EmailSender['send']>(send) };
    const task = new OrderDispatchedEmailTask(app.get<Env>(ENV), orderEmailsOf(shop), sender);
    const logger = createLogger('worker', { write: () => {} });
    const runner = new OutboxRunner(app.get(DatabaseService), app.get(OutboxRepository), logger, {
      handlers: { [TYPE]: task },
      maxAttempts: 3,
      retryBaseSeconds: 30,
      clock: () => new Date(),
    });
    const sent = () => sender.send.mock.calls.map(([email]: [Email]) => email);
    return { runner, sent };
  }

  it('ACOM-55 schedules one e-mail when the order leaves, and none in the other steps', async () => {
    const id = await buyReady();
    expect(await tasks()).toEqual([]);

    await advance(id, 4, 'out_for_delivery');
    await advance(id, 5, 'completed');

    expect(await tasks()).toMatchObject([
      { tenant_id: shop.stores.a, record_id: id, available_at: NOW },
    ]);
  });

  it('ACOM-55 schedules nothing when the change is refused', async () => {
    const id = await buy();

    const skipped = await advance(id, 2, 'out_for_delivery');
    const outdated = await advance(id, 1, 'out_for_delivery');

    expect([skipped.status, outdated.status]).toEqual([409, 409]);
    expect(await tasks()).toEqual([]);
  });

  it('ACOM-55 schedules nothing for a pickup, which never leaves', async () => {
    const id = await buyReady(shop.pickup());

    expect((await advance(id, 4, 'out_for_delivery')).status).toBe(409);
    await advance(id, 4, 'completed');

    expect(await tasks()).toEqual([]);
  });

  it('ACOM-55 schedules one e-mail for the same change sent many times at once', async () => {
    const id = await buyReady();

    await Promise.all(Array.from({ length: 10 }, () => advance(id, 4, 'out_for_delivery')));

    expect(await tasks()).toHaveLength(1);
  });

  it('ACOM-55 does not change the order when the e-mail cannot be scheduled', async () => {
    const id = await buyReady();
    await shop.query(`CREATE FUNCTION refuse_task() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'refused by the test'; END $$`);
    await shop.query(`CREATE TRIGGER refuse BEFORE INSERT ON outbox_messages
      FOR EACH ROW EXECUTE FUNCTION refuse_task()`);

    try {
      expect((await advance(id, 4, 'out_for_delivery')).status).toBe(500);
    } finally {
      await shop.query('DROP FUNCTION refuse_task CASCADE');
    }

    expect(await readStatus()).toEqual({ status: 'ready' });
  });

  it('ACOM-55 ACOM-56 the worker sends it to the buyer, with a link that opens', async () => {
    await dispatch();
    await shop.query(
      `UPDATE outbox_messages SET available_at = now() - interval '1 hour' WHERE type = $1`,
      [TYPE],
    );

    startProcess('dist/worker.js', {
      DATABASE_URL: shop.api.database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: 'http://localhost:3000',
      SMTP_URL: mailpit.smtpUrl,
      EMAIL_FROM: 'nao-responda@florize.local',
    });

    await vi.waitFor(async () => expect((await tasks())[0]!.processed_at).not.toBeNull(), {
      timeout: 10_000,
      interval: 100,
    });
    const dispatched = (await mailpit.emails()).filter(({ subject }) =>
      subject.includes('saiu para entrega'),
    );
    expect(dispatched).toMatchObject([
      { to: [BUYER], subject: 'Seu pedido 1001 saiu para entrega' },
    ]);
    const token = LINK.exec(dispatched[0]!.text)![1];
    expect((await shop.api.send('GET', `/order-links/${token}`)).status).toBe(200);
  });

  it('ACOM-57 keeps the order and tries again when the sending fails', async () => {
    await dispatch();
    let failures = 1;
    const { runner, sent } = createRunner(async () => {
      if (failures-- > 0) throw new Error('the server is out');
    });

    await runner.runBatch();
    const [waiting] = await tasks();
    expect(waiting).toMatchObject({ processed_at: null });
    expect(waiting!.available_at.getTime() - NOW.getTime()).toBe(30_000);
    expect(await readStatus()).toEqual({ status: 'out_for_delivery' });
    vi.setSystemTime(waiting!.available_at);
    await runner.runBatch();

    expect(sent()).toHaveLength(2);
    expect(sent()[1]).toEqual(sent()[0]);
    expect((await tasks())[0]!.processed_at).not.toBeNull();
  });
});
