import { connect, createServer, type AddressInfo, type Socket } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { Controller, Get, Module } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { findFreePort } from './free-port.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const LIMIT_MS = 5_000;
const STORE = '0197a1b2-0000-7000-8000-00000000000a';
const UNAVAILABLE = { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' };
const ROUTES = ['query', 'manual-query', 'transaction', 'store-transaction'];

/** Replaced by the test that cuts the connections. */
let cutConnections = () => {};

@Controller('users')
class UsersController {
  constructor(private readonly database: DatabaseService) {}

  @Get('query')
  query() {
    return this.database.client.user.count();
  }

  @Get('manual-query')
  manualQuery() {
    return this.database.client.$queryRaw`SELECT count(*)::int FROM users`;
  }

  @Get('transaction')
  transaction() {
    return this.database.inTransaction(({ client }) => client.user.count());
  }

  @Get('store-transaction')
  storeTransaction() {
    return this.database.withTenant(STORE, ({ client }) => client.user.count());
  }

  @Get('query-after-cut')
  queryAfterCut() {
    cutConnections();
    // The driver still believes that its connection is open.
    return this.database.client.user.count();
  }

  @Get('slow-transaction')
  slowTransaction() {
    return this.database.inTransaction(
      ({ client }) => client.$queryRaw`SELECT pg_sleep(1.5)::text`,
    );
  }
}

/** Stands between the api and the database, to cut the open connections at an exact moment. */
async function startProxy(databaseUrl: string) {
  const { hostname, port } = new URL(databaseUrl);
  const open = new Set<Socket>();
  const server = createServer((socket) => {
    const upstream = connect(Number(port), hostname);
    for (const side of [socket, upstream]) side.on('error', () => side.destroy());
    socket.on('close', () => upstream.destroy());
    socket.pipe(upstream).pipe(socket);
    open.add(socket);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  const url = new URL(databaseUrl);
  url.hostname = '127.0.0.1';
  url.port = String((server.address() as AddressInfo).port);
  return {
    url: url.href,
    cutConnections() {
      for (const socket of open) socket.resetAndDestroy();
      open.clear();
    },
    stop: () => server.close(),
  };
}

function startApi(databaseUrl: string): Promise<TestApp> {
  @Module({
    imports: [DatabaseModule.forRoot(loadEnv({ DATABASE_URL: databaseUrl }))],
    controllers: [UsersController],
  })
  class UsersModule {}

  return startHttpApp(UsersModule);
}

describe('a route that uses the database', () => {
  let database: TestDatabase;
  let api: TestApp;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    api = await startApi(database.url('florize_app'));
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  async function call(route: string, { url }: TestApp = api) {
    const start = performance.now();
    const response = await fetch(`${url}/api/v1/users/${route}`);
    const body: unknown = await response.json();
    return { status: response.status, body, elapsedMs: performance.now() - start };
  }

  async function waitUntilUp(route: string): Promise<number> {
    const deadline = Date.now() + 20_000;
    for (;;) {
      const { status } = await call(route);
      if (status === 200 || Date.now() > deadline) return status;
      await sleep(200);
    }
  }

  it.each([
    ['frozen', () => database.freeze(), () => database.unfreeze()],
    ['stopped', () => database.shutDown(), () => database.startAgain()],
  ])(
    'AUTH-56 answers 503 within 5 seconds with the database %s, and 200 when it is back',
    async (_state, breakDatabase, repairDatabase) => {
      // Leaves open connections behind, as in an api that was already working.
      for (const route of ROUTES) expect((await call(route)).status, route).toBe(200);
      api.clearLogs();

      const answers = [];
      await breakDatabase();
      try {
        // More than the 10 connections of the pool, so that some requests wait for one.
        const concurrent = [...ROUTES, ...ROUTES, ...ROUTES, ...ROUTES];
        answers.push(...(await Promise.all(concurrent.map((route) => call(route)))));
        // By now the open connections were discarded, so these start from zero.
        for (const route of ROUTES) answers.push(await call(route));
      } finally {
        await repairDatabase();
      }

      expect(answers).toHaveLength(20);
      for (const { status, body, elapsedMs } of answers) {
        expect(body).toEqual(UNAVAILABLE);
        expect(status).toBe(503);
        expect(elapsedMs).toBeLessThan(LIMIT_MS);
      }
      expect(api.logs().filter(({ level }) => level === 'error')).toHaveLength(20);

      for (const route of ROUTES) expect(await waitUntilUp(route), route).toBe(200);
    },
    60_000,
  );

  it('AUTH-56 answers 503 to a request that was using the database when it stopped', async () => {
    const inProgress = call('slow-transaction');
    await sleep(500);
    await database.shutDown();
    try {
      expect(await inProgress).toMatchObject({ status: 503, body: UNAVAILABLE });
    } finally {
      await database.startAgain();
    }
    expect(await waitUntilUp('query')).toBe(200);
  });

  it('AUTH-56 answers 503 when the connection was just cut, and 200 to the next request', async () => {
    const proxy = await startProxy(database.url('florize_app'));
    const behindProxy = await startApi(proxy.url);
    cutConnections = proxy.cutConnections;
    try {
      expect((await call('query', behindProxy)).status).toBe(200);

      const answer = await call('query-after-cut', behindProxy);

      expect(answer).toMatchObject({ status: 503, body: UNAVAILABLE });
      expect((await call('query', behindProxy)).status).toBe(200);
    } finally {
      await behindProxy.app.close();
      proxy.stop();
    }
  });

  // `localhost`, used above, is two addresses, and the error for a single one is different.
  it('AUTH-56 answers 503 when nothing answers at the only address of the database', async () => {
    const url = `postgresql://florize_app:unused@127.0.0.1:${await findFreePort()}/florize`;
    const disconnected = await startApi(url);
    try {
      for (const route of ROUTES) {
        const answer = await call(route, disconnected);
        expect(answer, route).toMatchObject({ status: 503, body: UNAVAILABLE });
      }
    } finally {
      await disconnected.app.close();
    }
  });
});
