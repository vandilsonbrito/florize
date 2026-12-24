import { execFileSync } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const PING_LIMIT_MS = 4_000;

describe('DatabaseService', () => {
  let database: TestDatabase;
  const services: DatabaseService[] = [];

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
  });

  afterEach(async () => {
    await Promise.all(services.splice(0).map((service) => service.onApplicationShutdown()));
  });

  afterAll(async () => {
    await database?.stop();
  });

  function createService(): DatabaseService {
    const service = new DatabaseService(loadEnv({ DATABASE_URL: database.url('florize_app') }));
    services.push(service);
    return service;
  }

  async function whileFrozen<T>(action: () => Promise<T>): Promise<T> {
    execFileSync('docker', ['pause', database.container.getId()]);
    try {
      return await action();
    } finally {
      execFileSync('docker', ['unpause', database.container.getId()]);
    }
  }

  async function timedPing(service: DatabaseService) {
    const start = performance.now();
    const isUp = await service.ping();
    return { isUp, elapsedMs: performance.now() - start };
  }

  it('FUND-20 connects as the application role, not as the role that runs migrations', async () => {
    const [connection] = await createService().client.$queryRaw<
      { application: string; migrations: string }[]
    >`SELECT current_user::text AS application, tableowner::text AS migrations
      FROM pg_tables WHERE tablename = '_prisma_migrations'`;

    expect(connection).toEqual({ application: 'florize_app', migrations: 'florize_migrator' });
  });

  it('FUND-27 uses UTC even when the database defaults to another time zone', async () => {
    await database.query(
      'florize_migrator',
      `ALTER DATABASE florize SET timezone TO 'America/Sao_Paulo'`,
    );
    const defaults = await database.query('florize_app', 'SHOW timezone');
    expect(defaults).toEqual([{ TimeZone: 'America/Sao_Paulo' }]);

    const connection = await createService().client.$queryRaw`SHOW timezone`;

    expect(connection).toEqual([{ TimeZone: 'UTC' }]);
  });

  it('answers the ping while the database responds', async () => {
    expect(await createService().ping()).toBe(true);
  });

  it('gives up on the ping within 4 seconds when the database freezes, then recovers', async () => {
    const service = createService();
    expect(await service.ping()).toBe(true);

    const frozen = await whileFrozen(() => timedPing(service));

    expect(frozen.isUp).toBe(false);
    expect(frozen.elapsedMs).toBeLessThan(PING_LIMIT_MS);
    expect(await service.ping()).toBe(true);
  });

  it('gives up on the first connection within 4 seconds when the database is frozen', async () => {
    const service = createService();

    const frozen = await whileFrozen(() => timedPing(service));

    expect(frozen.isUp).toBe(false);
    expect(frozen.elapsedMs).toBeLessThan(PING_LIMIT_MS);
  });
});
