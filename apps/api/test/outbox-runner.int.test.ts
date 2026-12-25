import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { createLogger } from '../src/shared/logging/logger.js';
import { OutboxRepository } from '../src/shared/outbox/outbox.repository.js';
import { OutboxRunner, type TaskHandler } from '../src/shared/outbox/outbox-runner.js';
import { OutboxService } from '../src/shared/outbox/outbox.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import type { LogRecord } from './processes.js';
import { loadTestEnv } from './test-env.js';

const STORE = '0197a1b2-0000-7000-8000-00000000000a';
const RECORD = '0197a1b2-0000-7000-8000-000000000001';
const START = new Date('2027-01-10T12:00:00.000Z');
const SECOND = 1_000;
const MAX_ATTEMPTS = 4;
const PERSONAL = 'maria@example.com';

describe('outbox runner', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let now: Date;
  let lines: string[] = [];
  const logger = createLogger('worker', { write: (line) => lines.push(line) });
  const repository = new OutboxRepository();
  const outbox = new OutboxService(repository);

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'DELETE FROM outbox_messages');
    now = START;
    lines = [];
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  const createRunner = (handlers: Record<string, TaskHandler['run']>, clock = () => now) =>
    new OutboxRunner(service, repository, logger, {
      handlers: Object.fromEntries(Object.entries(handlers).map(([type, run]) => [type, { run }])),
      maxAttempts: MAX_ATTEMPTS,
      retryBaseSeconds: 30,
      clock,
    });
  const add = (type = 'test.task', tenantId?: string, availableAt = START) =>
    outbox.add(service, { type, recordId: RECORD, tenantId, availableAt });
  const readAll = () => service.client.outboxMessage.findMany({ orderBy: { createdAt: 'asc' } });
  const read = async () => (await readAll())[0]!;
  const logs = () => lines.map((line) => JSON.parse(line) as LogRecord);
  const logsOf = (msg: string) => logs().filter((record) => record.msg === msg);
  const later = (milliseconds: number) => new Date(now.getTime() + milliseconds);
  const fail = () => Promise.reject(new Error(`could not send to ${PERSONAL}`));
  const gate = () => {
    let open!: () => void;
    const closed = new Promise<void>((resolve) => (open = resolve));
    return { open, closed };
  };

  it('TEAM-03 gives the task to its handler, locked for 60 seconds, and completes it', async () => {
    await add('test.task', STORE);
    const run = vi.fn(async () => {
      expect((await read()).lockedUntil).toEqual(later(60 * SECOND));
    });

    await createRunner({ 'test.task': run }).runBatch();

    expect(run).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ recordId: RECORD, tenantId: STORE }),
    );
    expect(await read()).toMatchObject({ processedAt: START, deadAt: null, attempts: 1 });
    expect(logsOf('task completed')).toMatchObject([{ taskId: (await read()).id }]);
  });

  it('TEAM-03 takes 10 tasks at a time', async () => {
    for (let index = 0; index < 11; index += 1) await add();
    const run = vi.fn(async () => {});

    await createRunner({ 'test.task': run }).runBatch();

    expect(run).toHaveBeenCalledTimes(10);
  });

  it('TEAM-07 TEAM-08 doubles the wait and gives up at the limit', async () => {
    await add();
    const run = vi.fn(fail);
    const runner = createRunner({ 'test.task': run });

    for (const wait of [30 * SECOND, 60 * SECOND, 120 * SECOND]) {
      await runner.runBatch();
      const { availableAt, deadAt } = await read();
      expect(availableAt).toEqual(later(wait));
      expect(deadAt).toBeNull();
      now = availableAt;
    }
    await runner.runBatch();
    const { id, deadAt, processedAt } = await read();
    now = later(86_400 * SECOND);
    await runner.runBatch();

    expect([deadAt, processedAt]).toEqual([expect.any(Date), null]);
    expect(run).toHaveBeenCalledTimes(MAX_ATTEMPTS);
    expect(logsOf('task failed')).toHaveLength(MAX_ATTEMPTS);
    expect(logsOf('task gave up')).toMatchObject([{ level: 'error', taskId: id }]);
  });

  it('TEAM-08 gives up, without running it, a task that kept killing the worker', async () => {
    await add();
    await database.query('florize_app', 'UPDATE outbox_messages SET attempts = $1', [MAX_ATTEMPTS]);
    const run = vi.fn(async () => {});

    await createRunner({ 'test.task': run }).runBatch();

    expect(run).not.toHaveBeenCalled();
    expect((await read()).deadAt).toEqual(START);
    expect(logsOf('task gave up')).toHaveLength(1);
  });

  it('TEAM-09 does not hold the other tasks of the batch behind one that fails', async () => {
    await add('test.stuck');
    await add();
    await add();
    const stuck = gate();
    const runner = createRunner({
      'test.stuck': () => stuck.closed.then(fail),
      'test.task': async () => {},
    });

    const batch = runner.runBatch();
    await vi.waitFor(() => expect(logsOf('task completed')).toHaveLength(2));
    stuck.open();
    await batch;

    expect(logsOf('task failed')).toHaveLength(1);
  });

  it('TEAM-07 counts an unknown type as a failure, to be tried again', async () => {
    await add('test.from_a_newer_api');

    await createRunner({}).runBatch();

    expect(await read()).toMatchObject({ attempts: 1, availableAt: later(30 * SECOND) });
    expect(logsOf('task failed')).toHaveLength(1);
  });

  it('TEAM-08 records an error when the result cannot be saved', async () => {
    await add();
    const failure = new Error('database gone');
    vi.spyOn(repository, 'complete').mockRejectedValue(failure);
    vi.spyOn(repository, 'retryAt').mockRejectedValue(failure);

    await createRunner({ 'test.task': async () => {} }).runBatch();

    expect(logsOf('task result not saved')).toMatchObject([
      { level: 'error', taskId: (await read()).id, err: { type: 'Error' } },
    ]);
  });

  it('TEAM-10 never records the message of the error of a task', async () => {
    await add();

    await createRunner({ 'test.task': fail }).runBatch();

    expect(logsOf('task failed')).toMatchObject([{ level: 'warn', err: { type: 'Error' } }]);
    expect(lines.join('')).not.toContain(PERSONAL);
  });

  it('TEAM-12 records and passes on the correlation id of the task', async () => {
    await add();
    const { correlationId } = await read();

    await createRunner({ 'test.task': () => add('test.next') }).runBatch();

    expect(logsOf('task completed')).toMatchObject([{ correlationId }]);
    expect((await readAll()).map((task) => task.correlationId)).toEqual([
      correlationId,
      correlationId,
    ]);
  });

  describe('once started', () => {
    let runner: OutboxRunner;

    afterEach(() => runner.beforeApplicationShutdown());

    const realClock = () => new Date();
    const addDue = () => add('test.task', undefined, new Date());
    const waitUntilDone = () =>
      vi.waitFor(async () => expect((await read()).processedAt).not.toBeNull(), {
        timeout: 3_000,
      });

    it('TEAM-03 looks for tasks again and again, also after a failure to claim', async () => {
      vi.spyOn(repository, 'claim').mockRejectedValueOnce(new Error('database gone'));
      runner = createRunner({ 'test.task': async () => {} }, realClock);

      runner.start();
      await addDue();
      await waitUntilDone();

      expect(logsOf('could not claim tasks')).toMatchObject([{ level: 'error' }]);
    });

    it('TEAM-05 lets the batch in hand end before it stops, and takes no other', async () => {
      await addDue();
      const running = gate();
      const started = gate();
      runner = createRunner(
        {
          'test.task': () => {
            started.open();
            return running.closed;
          },
        },
        realClock,
      );
      runner.start();
      await started.closed;

      let isStopped = false;
      const stopped = runner.beforeApplicationShutdown().then(() => (isStopped = true));
      await sleep(50);
      expect(isStopped).toBe(false);
      running.open();
      await stopped;
      await addDue();
      await sleep(1_200);

      const tasks = await readAll();
      expect(tasks.map(({ processedAt }) => processedAt !== null)).toEqual([true, false]);
    });
  });
});
