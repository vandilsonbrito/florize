import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { killProcesses, startProcess } from './processes.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';

const WORKER = 'dist/worker.js';
const TEST_WORKER = 'test/fixtures/worker-with-test-task.mjs';
const RECORD = '0197a1b2-0000-7000-8000-000000000001';

interface Task {
  id: string;
  attempts: number;
  locked_until: Date | null;
  processed_at: Date | null;
  dead_at: Date | null;
}

describe('worker and the outbox', () => {
  let database: TestDatabase;
  let directory: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    directory = await mkdtemp(join(tmpdir(), 'florize-worker-'));
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'DELETE FROM outbox_messages');
  });

  afterEach(() => killProcesses());

  afterAll(async () => {
    await database?.stop();
    await rm(directory, { recursive: true, force: true });
  });

  const startWorker = (entry = TEST_WORKER, env: Record<string, string> = {}) =>
    startProcess(entry, {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      SMTP_URL: 'smtp://localhost:1',
      EMAIL_FROM: 'nao-responda@florize.local',
      TMPDIR: directory,
      ...env,
    });

  const addTask = () =>
    database.query(
      'florize_app',
      `INSERT INTO outbox_messages (type, record_id, correlation_id, available_at)
       VALUES ('test.task', $1, 'from-the-request', now())`,
      [RECORD],
    );
  const readTask = async () =>
    (
      await database.query<Task & Record<string, unknown>>(
        'florize_app',
        'SELECT * FROM outbox_messages',
      )
    )[0]!;
  const waitForTask = (check: (task: Task) => void) =>
    vi.waitFor(async () => check(await readTask()), { timeout: 10_000, interval: 50 });
  const isClaimed = (task: Task) => expect(task.locked_until).not.toBeNull();
  const isDone = (task: Task) => expect(task.processed_at).not.toBeNull();

  it('TEAM-12 runs a task and records it with the correlation id of the request', async () => {
    await addTask();
    const worker = startWorker();

    expect(await worker.waitForLog('task completed')).toMatchObject({
      name: 'worker',
      correlationId: 'from-the-request',
      taskId: (await readTask()).id,
    });
    isDone(await readTask());
  });

  it('TEAM-07 has no type of task yet, and keeps the unknown one to try again', async () => {
    await addTask();
    const worker = startWorker(WORKER);

    await worker.waitForLog('task failed');

    await waitForTask((task) =>
      expect(task).toMatchObject({ attempts: 1, locked_until: null, processed_at: null }),
    );
  });

  it('TEAM-08 gives up at the limit of the environment', async () => {
    await addTask();
    const worker = startWorker(TEST_WORKER, { TEST_TASK_FAILS: '1', OUTBOX_MAX_ATTEMPTS: '1' });

    await worker.waitForLog('task gave up');

    expect((await readTask()).dead_at).not.toBeNull();
  });

  it('TEAM-05 leaves to the next worker the task of one that was killed', async () => {
    await addTask();
    const killed = startWorker(TEST_WORKER, { TEST_TASK_MS: '60000' });
    await waitForTask(isClaimed);
    await killed.stop('SIGKILL');
    expect((await readTask()).processed_at).toBeNull();
    // As if the 60 seconds of the lock had passed.
    await database.query('florize_app', 'UPDATE outbox_messages SET locked_until = now()');

    startWorker();

    await waitForTask(isDone);
    expect((await readTask()).attempts).toBe(2);
  });

  it('TEAM-05 finishes the running task on SIGTERM, and only then stops', async () => {
    await addTask();
    const worker = startWorker(TEST_WORKER, { TEST_TASK_MS: '2000' });
    await waitForTask(isClaimed);

    const { code, elapsedMs } = await worker.stop('SIGTERM');

    expect(code).toBe(0);
    expect(elapsedMs).toBeGreaterThan(1_000);
    expect(elapsedMs).toBeLessThan(9_000);
    isDone(await readTask());
  });

  it('TEAM-05 runs tasks again by itself after the database restarts', async () => {
    const worker = startWorker();
    await worker.waitForLog('worker ready');

    await database.shutDown();
    try {
      await worker.waitForLog('could not claim tasks');
    } finally {
      await database.startAgain();
    }
    // The database takes a moment to accept connections again.
    await vi.waitFor(addTask, { timeout: 10_000, interval: 200 });

    await waitForTask(isDone);
    expect(worker.isRunning()).toBe(true);
  });
});
