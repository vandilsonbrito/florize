import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OrdersApi } from './orders-api.js';
import { killProcesses, startProcess } from './processes.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

interface Task {
  processed_at: Date | null;
  dead_at: Date | null;
}

describe('the worker and the time of an order', () => {
  let shop: OrdersApi;
  let directory: string;

  beforeAll(async () => {
    shop = await OrdersApi.start();
    directory = await mkdtemp(join(tmpdir(), 'florize-worker-'));
  });

  beforeEach(async () => {
    await shop.reset();
    const answer = await shop.buy();
    expect(answer.status, answer.text).toBe(201);
  });

  afterEach(() => killProcesses());

  afterAll(async () => {
    await shop?.api.stop();
    await rm(directory, { recursive: true, force: true });
  });

  const startWorker = (env: Record<string, string> = {}) =>
    startProcess('dist/worker.js', {
      DATABASE_URL: shop.api.database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      SMTP_URL: 'smtp://localhost:1',
      EMAIL_FROM: 'nao-responda@florize.local',
      TMPDIR: directory,
      ...env,
    });
  /** As if the 20 minutes of the order had ended while no worker was running. */
  const endTime = () =>
    shop.query(`UPDATE outbox_messages SET available_at = now() - interval '1 hour'`);
  const waitForTask = (check: (task: Task) => void) =>
    vi.waitFor(async () => check((await shop.query<Task>('SELECT * FROM outbox_messages'))[0]!), {
      timeout: 10_000,
      interval: 50,
    });
  const readOrder = async () => (await shop.query('SELECT status FROM orders'))[0];

  it('CHEC-54 CHEC-61 expires an order whose time ended while it was stopped', async () => {
    await endTime();

    startWorker();

    await waitForTask((task) => expect(task.processed_at).not.toBeNull());
    expect(await readOrder()).toEqual({ status: 'expired' });
    expect((await shop.kept()).reserved).toBe(0);
  });

  it('CHEC-83 gives up on an expiry that keeps failing, and writes it down', async () => {
    // The places cannot be given back, so the expiry fails.
    await shop.query('UPDATE capacity_slots SET reserved_units = 0');
    await endTime();

    const worker = startWorker({ OUTBOX_MAX_ATTEMPTS: '1' });

    expect(await worker.waitForLog('task gave up')).toMatchObject({ level: 'error' });
    await waitForTask((task) => expect(task.dead_at).not.toBeNull());
    expect(await readOrder()).toEqual({ status: 'pending_payment' });
  });
});
