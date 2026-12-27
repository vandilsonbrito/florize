import { Agent, get } from 'node:http';
import { createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from './free-port.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { TEST_LINK_TOKEN_SECRET, TEST_STORAGE } from './test-env.js';
import { killProcesses, startProcess, stopWhileLoading, type TestProcess } from './processes.js';

const API = 'dist/main.js';
const API_WITH_TEST_ROUTES = 'test/fixtures/api-with-test-routes.mjs';
const LIMIT_MS = 10_000;
const PERSONAL = {
  password: 'S3nha-secreta!',
  email: 'maria@example.com',
  cardMessage: 'Feliz aniversário\nCom amor',
};

describe('api process', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await startPostgres();
  });

  afterEach(() => killProcesses());

  afterAll(async () => {
    await database?.stop();
  });

  async function startApi(
    entry = API,
    env: Record<string, string> = {},
  ): Promise<{ api: TestProcess; url: string; port: number }> {
    const port = await findFreePort();
    const api = startProcess(entry, {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...TEST_STORAGE,
      PORT: String(port),
      ...env,
    });
    await api.waitForLog('api ready');
    return { api, url: `http://localhost:${port}/api/v1`, port };
  }

  it.each([
    ['DATABASE_URL', 'is missing', undefined],
    ['DATABASE_URL', 'is invalid', 'mysql://florize:leaked-value@localhost/florize'],
    ['PORT', 'is invalid', 'leaked-value'],
    ['WEB_ORIGIN', 'has a path', 'http://leaked-value.test/entrar'],
    ['S3_BUCKET', 'is missing', undefined],
  ])('FUND-131 ends with an error that names %s when it %s', async (name, _case, value) => {
    const env: Record<string, string> = {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...TEST_STORAGE,
    };
    delete env[name];
    if (value) env[name] = value;

    const api = startProcess(API, env);

    expect(await api.waitForExit()).toBe(1);
    expect(api.logs()).toEqual([
      {
        time: expect.any(String),
        level: 'fatal',
        name: 'api',
        msg: `Invalid environment variables: ${name}`,
      },
    ]);
    expect(api.output()).not.toContain('leaked-value');
  });

  it('FUND-28 answers on the configured port', async () => {
    const { url } = await startApi();

    expect((await fetch(`${url}/health`)).status).toBe(200);
  });

  /** The address that the other devices of the same network use. */
  function networkAddress(): string {
    const addresses = Object.values(networkInterfaces()).flatMap((entries) => entries ?? []);
    const external = addresses.find(({ family, internal }) => family === 'IPv4' && !internal);
    if (!external) throw new Error('This test needs a network');
    return external.address;
  }

  it('answers only on this machine when no address is set', async () => {
    const { port } = await startApi();

    expect((await fetch(`http://127.0.0.1:${port}/api/v1/health`)).status).toBe(200);
    await expect(fetch(`http://${networkAddress()}:${port}/api/v1/health`)).rejects.toThrow();
  });

  it('answers on the network when LISTEN_ADDRESS opens it', async () => {
    const { port } = await startApi(API, { LISTEN_ADDRESS: '0.0.0.0' });

    expect((await fetch(`http://${networkAddress()}:${port}/api/v1/health`)).status).toBe(200);
  });

  it('FUND-46 ends without the message of the error when the api cannot be created', async () => {
    const api = startProcess('test/fixtures/api-that-cannot-start.mjs', {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...TEST_STORAGE,
    });

    expect(await api.waitForExit()).toBe(1);
    expect(api.logs().at(-1)).toMatchObject({
      msg: 'unexpected error',
      err: { type: 'Error', stack: expect.stringContaining('api-that-cannot-start') },
    });
    expect(api.output()).not.toMatch(/maria|Flores/);
  });

  it('ends with an error that has its code when the port is taken', async () => {
    const other = createServer();
    const port = await findFreePort();
    await new Promise<void>((resolve) => other.listen(port, '127.0.0.1', resolve));

    const api = startProcess(API, {
      DATABASE_URL: database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      ...TEST_STORAGE,
      PORT: String(port),
    });

    const code = await api.waitForExit();
    await new Promise((resolve) => other.close(resolve));
    expect(code).toBe(1);
    expect(api.logs().at(-1)).toMatchObject({ level: 'fatal', err: { code: 'EADDRINUSE' } });
  });

  it('FUND-46 writes nothing personal to any output, not even when the process crashes', async () => {
    const { api, url } = await startApi(API_WITH_TEST_ROUTES);
    const post = (path: string, body = JSON.stringify(PERSONAL)) =>
      fetch(`${url}/test/${path}?email=${PERSONAL.email}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
        body,
      });

    expect((await post('fail')).status).toBe(500);
    expect((await post('fail', JSON.stringify(PERSONAL).slice(0, -1))).status).toBe(400);
    expect((await fetch(`${url}/test/${PERSONAL.email}%E0%A4%A`)).status).toBe(400);
    await post('crash');

    expect(await api.waitForExit()).toBe(1);
    expect(api.logs().at(-1)).toMatchObject({
      level: 'fatal',
      err: { type: 'Error', stack: expect.stringContaining('TestController.fail') },
    });
    expect(api.output()).not.toMatch(/S3nha|maria|anivers|Com amor/);
  });

  describe.each(['SIGTERM', 'SIGINT'] as const)('on %s', (signal) => {
    it('FUND-38 ends with code 0 while it still loads its modules', async () => {
      const api = startProcess(API, {
        DATABASE_URL: database.url('florize_app'),
        LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
        PAYMENT_PROVIDER: 'simulated',
        ...TEST_STORAGE,
        PORT: String(await findFreePort()),
        ...stopWhileLoading(signal),
      });

      expect(await api.waitForExit()).toBe(0);
    });

    it('FUND-38 ends with code 0', async () => {
      const { api, url } = await startApi();
      // A client that keeps its connection open must not delay the end.
      const agent = new Agent({ keepAlive: true });
      await new Promise((resolve, reject) => {
        get(`${url}/health`, { agent }, (response) => response.resume().on('end', resolve)).on(
          'error',
          reject,
        );
      });

      const { code, elapsedMs } = await api.stop(signal);

      agent.destroy();
      expect(code).toBe(0);
      expect(elapsedMs).toBeLessThan(LIMIT_MS);
    });

    it('FUND-39 first answers the request in progress, which can still use the database', async () => {
      const { api, url } = await startApi(API_WITH_TEST_ROUTES);
      const inProgress = fetch(`${url}/test/slow/3000`);
      await sleep(500);

      const stopped = api.stop(signal);
      await sleep(500);
      await expect(fetch(`${url}/health`)).rejects.toThrow();

      const response = await inProgress;
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ database: true });
      const { code, elapsedMs } = await stopped;
      expect(code).toBe(0);
      expect(elapsedMs).toBeGreaterThan(2_000);
      expect(elapsedMs).toBeLessThan(LIMIT_MS);
      expect(api.logs()).toContainEqual(
        expect.objectContaining({ msg: 'request completed', statusCode: 200 }),
      );
    });
  });

  it('FUND-39 answers a request that ends 9.3 seconds after the signal', async () => {
    const { api, url } = await startApi(API_WITH_TEST_ROUTES);
    // The first request of a process is slow, and this one ends 0.4 seconds before the deadline.
    await fetch(`${url}/test/slow/0`);
    const inProgress = fetch(`${url}/test/slow/9800`);
    await sleep(500);

    const { code, elapsedMs } = await api.stop('SIGTERM');

    const response = await inProgress;
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ database: true });
    expect(code).toBe(0);
    expect(elapsedMs).toBeGreaterThan(9_000);
    expect(elapsedMs).toBeLessThan(LIMIT_MS);
  });

  it('FUND-38 ends with code 0 within 10 seconds when a request takes longer than that', async () => {
    const { api, url } = await startApi(API_WITH_TEST_ROUTES);
    const interrupted = fetch(`${url}/test/slow/30000`).then(
      () => 'answered',
      () => 'interrupted',
    );
    await sleep(500);

    const { code, elapsedMs } = await api.stop('SIGTERM');

    expect(code).toBe(0);
    expect(elapsedMs).toBeLessThan(LIMIT_MS);
    // It waited as long as it could before giving up on the request.
    expect(elapsedMs).toBeGreaterThan(8_000);
    expect(await interrupted).toBe('interrupted');
  });

  it.each([
    ['stopped', () => database.shutDown(), () => database.startAgain()],
    ['frozen', () => database.freeze(), () => database.unfreeze()],
  ])(
    'FUND-38 ends with code 0 when the database is %s',
    async (_state, breakDatabase, repairDatabase) => {
      const { api, url } = await startApi();
      expect((await fetch(`${url}/health`)).status).toBe(200);

      await breakDatabase();
      try {
        const { code, elapsedMs } = await api.stop('SIGTERM');

        expect(code).toBe(0);
        expect(elapsedMs).toBeLessThan(LIMIT_MS);
      } finally {
        await repairDatabase();
      }
    },
  );
});
