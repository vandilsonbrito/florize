import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startPostgres, type TestDatabase } from './postgres.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';
import { killProcesses, startProcess, stopWhileLoading } from './processes.js';

const WORKER = 'dist/worker.js';
const LIMIT_MS = 10_000;
const READY = 'worker ready';
const RETRY = 'database unavailable, trying again in 2 seconds';
const VARIABLES = {
  LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
  SMTP_URL: 'smtp://localhost:1',
  EMAIL_FROM: 'nao-responda@florize.local',
};

describe('worker process', () => {
  let database: TestDatabase;
  let directory: string;
  let readyFile: string;

  beforeAll(async () => {
    database = await startPostgres();
  });

  beforeEach(async () => {
    // Each worker gets its own temporary directory, as each container has.
    directory = await mkdtemp(join(tmpdir(), 'florize-worker-'));
    readyFile = join(directory, 'florize-worker-ready');
  });

  afterEach(async () => {
    killProcesses();
    await rm(directory, { recursive: true, force: true });
  });

  afterAll(async () => {
    await database?.stop();
  });

  const startWorker = (env: Record<string, string> = {}) =>
    startProcess(WORKER, {
      ...VARIABLES,
      DATABASE_URL: database.url('florize_app'),
      TMPDIR: directory,
      ...env,
    });

  /** Runs the action without a database and always brings it back. */
  async function withoutDatabase<T>(action: () => Promise<T>): Promise<T> {
    await database.shutDown();
    try {
      return await action();
    } finally {
      await database.startAgain();
    }
  }

  it.each([
    ['is missing', undefined],
    ['is invalid', 'mysql://florize:leaked-value@localhost/florize'],
  ])('FUND-131 ends with an error that names DATABASE_URL when it %s', async (_case, value) => {
    const worker = startProcess(WORKER, {
      ...VARIABLES,
      TMPDIR: directory,
      ...(value && { DATABASE_URL: value }),
    });

    expect(await worker.waitForExit()).toBe(1);
    expect(worker.logs()).toEqual([
      {
        time: expect.any(String),
        level: 'fatal',
        name: 'worker',
        msg: 'Invalid environment variables: DATABASE_URL',
      },
    ]);
    expect(worker.output()).not.toContain('leaked-value');
  });

  it('FUND-34 records that it is ready once it is connected to the database', async () => {
    const worker = startWorker();

    expect(await worker.waitForLog(READY)).toMatchObject({ level: 'info', name: 'worker' });
    const connections = await database.query<{ count: number }>(
      'florize_migrator',
      `SELECT count(*)::int AS count FROM pg_stat_activity WHERE usename = 'florize_app'`,
    );
    expect(connections[0]?.count).toBeGreaterThan(0);
    expect(existsSync(readyFile)).toBe(true);
  });

  it('FUND-35 keeps running without tasks after its idle database connection is closed', async () => {
    const worker = startWorker();
    await worker.waitForLog(READY);

    // The pool closes idle connections after 10 seconds. From then on, nothing but the worker
    // itself keeps the process alive.
    await expect
      .poll(
        () =>
          database.query(
            'florize_migrator',
            `SELECT pid FROM pg_stat_activity WHERE usename = 'florize_app'`,
          ),
        { timeout: 20_000, interval: 500 },
      )
      .toEqual([]);
    await sleep(3_000);

    expect(worker.isRunning()).toBe(true);
    expect((await worker.stop('SIGTERM')).code).toBe(0);
  });

  it('FUND-36 records the failure and tries every 2 seconds until the database is there', async () => {
    // A worker that was killed leaves its file behind.
    await writeFile(readyFile, '');

    const worker = await withoutDatabase(async () => {
      const started = startWorker();
      await started.waitForLog(RETRY, 3);
      expect(started.logs().map(({ msg }) => msg)).not.toContain(READY);
      expect(existsSync(readyFile)).toBe(false);
      return started;
    });

    await worker.waitForLog(READY);
    expect(existsSync(readyFile)).toBe(true);
    const failures = worker.logs().filter(({ msg }) => msg === RETRY);
    expect(failures[0]).toMatchObject({ level: 'warn', name: 'worker' });
    const times = failures.slice(0, 3).map(({ time }) => Date.parse(String(time)));
    for (const [index, time] of times.slice(1).entries()) {
      const waited = time - Number(times[index]);
      expect(waited).toBeGreaterThan(1_900);
      expect(waited).toBeLessThan(3_000);
    }
  });

  describe.each(['SIGTERM', 'SIGINT'] as const)('on %s', (signal) => {
    it('FUND-38 ends with code 0 while it still loads its modules', async () => {
      const worker = startWorker(stopWhileLoading(signal));

      expect(await worker.waitForExit()).toBe(0);
    });

    it('FUND-38 ends with code 0 while connected', async () => {
      const worker = startWorker();
      await worker.waitForLog(READY);

      const { code, elapsedMs } = await worker.stop(signal);

      expect(code).toBe(0);
      expect(elapsedMs).toBeLessThan(LIMIT_MS);
    });

    it('FUND-38 ends with code 0 while it waits for the database', async () => {
      await withoutDatabase(async () => {
        const worker = startWorker();
        await worker.waitForLog(RETRY);

        const { code, elapsedMs } = await worker.stop(signal);

        expect(code).toBe(0);
        expect(elapsedMs).toBeLessThan(LIMIT_MS);
      });
    });
  });

  it('FUND-38 ends with code 0 when the database is frozen', async () => {
    const worker = startWorker();
    await worker.waitForLog(READY);

    await database.freeze();
    try {
      const { code, elapsedMs } = await worker.stop('SIGTERM');

      expect(code).toBe(0);
      expect(elapsedMs).toBeLessThan(LIMIT_MS);
    } finally {
      await database.unfreeze();
    }
  });
});
