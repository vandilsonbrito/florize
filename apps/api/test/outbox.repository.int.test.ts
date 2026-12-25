import { Controller, Module, Post } from '@nestjs/common';
import { Client } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { OutboxRepository, type ClaimedTask } from '../src/shared/outbox/outbox.repository.js';
import { OutboxService } from '../src/shared/outbox/outbox.service.js';
import { startHttpApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

const STORE = '0197a1b2-0000-7000-8000-00000000000a';
const RECORD = '0197a1b2-0000-7000-8000-000000000001';
const NOW = new Date('2027-01-10T12:00:00.000Z');
const LOCKED_UNTIL = at(60_000);

function at(milliseconds: number): Date {
  return new Date(NOW.getTime() + milliseconds);
}

describe('outbox tasks', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  const repository = new OutboxRepository();
  const outbox = new OutboxService(repository);

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'DELETE FROM outbox_messages');
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  const add = (availableAt = NOW, type = 'test.task') =>
    outbox.add(service, { type, recordId: RECORD, availableAt });
  const claim = (now = NOW, limit = 10) =>
    repository.claim(service, { now, lockedUntil: new Date(now.getTime() + 60_000), limit });
  const readAll = () => service.client.outboxMessage.findMany({ orderBy: { availableAt: 'asc' } });
  const read = async () => (await readAll())[0]!;

  it('TEAM-01 TEAM-02 keeps the task only when the transaction of the change ends well', async () => {
    const failure = new Error('the change failed');
    const undone = service.inTransaction(async (tx) => {
      await outbox.add(tx, { type: 'test.task', recordId: RECORD });
      throw failure;
    });

    await expect(undone).rejects.toBe(failure);
    expect(await readAll()).toEqual([]);

    const before = Date.now();
    await service.withTenant(STORE, (tx) =>
      outbox.add(tx, { type: 'test.task', recordId: RECORD, tenantId: STORE }),
    );

    const task = await read();
    expect(task).toMatchObject({
      tenantId: STORE,
      type: 'test.task',
      recordId: RECORD,
      attempts: 0,
      lockedUntil: null,
      processedAt: null,
      deadAt: null,
    });
    // Without a date it can run right away.
    expect(task.availableAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(task.availableAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('TEAM-12 keeps the correlation id of the request that added the task', async () => {
    @Controller('tasks')
    class TasksController {
      @Post()
      async create() {
        await add();
      }
    }
    @Module({ controllers: [TasksController] })
    class TasksModule {}
    const api = await startHttpApp(TasksModule);

    try {
      await fetch(`${api.url}/api/v1/tasks`, {
        method: 'POST',
        headers: { 'X-Correlation-Id': 'from-the-request', Origin: 'http://localhost:3000' },
      });
    } finally {
      await api.app.close();
    }

    expect((await read()).correlationId).toBe('from-the-request');
  });

  it('TEAM-03 claims a task at the instant it is available, and not one millisecond before', async () => {
    await add();

    expect(await claim(at(-1))).toEqual([]);
    expect(await claim()).toEqual([
      {
        id: (await read()).id,
        tenantId: null,
        type: 'test.task',
        recordId: RECORD,
        correlationId: expect.any(String),
        attempts: 1,
      },
    ]);
    expect((await read()).lockedUntil).toEqual(LOCKED_UNTIL);
  });

  it('TEAM-04 TEAM-05 claims it again only when the lock ends', async () => {
    await add();
    await claim();

    expect(await claim(at(59_999))).toEqual([]);
    expect(await claim(LOCKED_UNTIL)).toMatchObject([{ attempts: 2 }]);
  });

  it('TEAM-03 claims the oldest first, no more than the limit', async () => {
    await add(at(-1_000), 'test.second');
    await add(at(-3_000), 'test.first');
    await add(NOW, 'test.third');

    const claimed = await claim(NOW, 2);

    expect(claimed.map(({ type }) => type).sort()).toEqual(['test.first', 'test.second']);
  });

  it('TEAM-04 skips, without waiting, the task that another worker is claiming', async () => {
    await add(at(-1), 'test.taken');
    await add(NOW, 'test.free');
    const other = new Client({ connectionString: database.url('florize_app') });
    await other.connect();
    try {
      await other.query('BEGIN');
      await other.query("SELECT 1 FROM outbox_messages WHERE type = 'test.taken' FOR UPDATE");

      expect(await claim()).toMatchObject([{ type: 'test.free' }]);
    } finally {
      await other.end();
    }
  });

  it('TEAM-04 gives each of 500 tasks to only one of 9 workers', async () => {
    await service.client.outboxMessage.createMany({
      data: Array.from({ length: 500 }, () => ({
        type: 'test.task',
        recordId: RECORD,
        correlationId: 'many',
        availableAt: NOW,
      })),
    });
    const drain = async () => {
      const ids: string[] = [];
      for (;;) {
        const tasks = await claim();
        if (tasks.length === 0) return ids;
        ids.push(...tasks.map(({ id }) => id));
      }
    };

    const claimed = (await Promise.all(Array.from({ length: 9 }, drain))).flat();

    expect(claimed).toHaveLength(500);
    expect(new Set(claimed).size).toBe(500);
  });

  const results = {
    complete: (task: ClaimedTask) => repository.complete(service, task, NOW),
    retryAt: (task: ClaimedTask) => repository.retryAt(service, task, at(30_000)),
    giveUp: (task: ClaimedTask) => repository.giveUp(service, task, NOW),
  };

  it.each(Object.entries(results))(
    'TEAM-04 does not let %s change a task that another worker claimed',
    async (_name, write) => {
      await add();
      const [late] = await claim();
      await claim(LOCKED_UNTIL);
      const current = await read();

      await write(late!);

      expect(await read()).toEqual(current);
    },
  );

  it.each([
    ['complete', { processedAt: NOW, deadAt: null }],
    ['giveUp', { processedAt: null, deadAt: NOW }],
  ] as const)('TEAM-08 never claims a task again after %s', async (name, expected) => {
    await add();
    const [task] = await claim();

    await results[name](task!);

    expect(await read()).toMatchObject(expected);
    expect(await claim(at(86_400_000))).toEqual([]);
  });

  it('TEAM-07 claims a task to retry only at the new instant', async () => {
    await add();
    const [task] = await claim();

    await results.retryAt(task!);

    expect(await read()).toMatchObject({ lockedUntil: null, attempts: 1 });
    expect(await claim(at(29_999))).toEqual([]);
    expect(await claim(at(30_000))).toMatchObject([{ attempts: 2 }]);
  });
});
