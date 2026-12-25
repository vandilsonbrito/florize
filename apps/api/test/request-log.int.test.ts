import { request } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { Body, Controller, Get, HttpCode, Logger, Module, Param, Post } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHttpApp, type TestApp } from './http-app.js';
import type { LogRecord } from './processes.js';

const TOKEN = 'tok-9f8e7d6c5b4a';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

@Controller()
class OrdersController {
  private readonly logger = new Logger(OrdersController.name);

  @Get('orders/:token')
  find() {
    this.logger.log('order found');
    return { found: true };
  }

  @Get('slow/:token')
  async slow() {
    await sleep(300);
    return { done: true };
  }

  @Post('steps/:number')
  @HttpCode(202)
  async steps(@Param('number') number: string, @Body() body: { delay: number }) {
    this.logger.log(`first ${number}`);
    await sleep(body.delay);
    this.logger.log(`second ${number}`);
    await new Promise<void>((resolve) => setImmediate(resolve));
    this.logger.warn(`third ${number}`);
    return { number };
  }
}

@Module({ controllers: [OrdersController] })
class OrdersModule {}

const isRequestEnd = ({ msg }: LogRecord) => /^request /.test(String(msg));

describe('request log', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await startHttpApp(OrdersModule);
  });

  beforeEach(() => api.clearLogs());

  afterAll(async () => {
    await api?.app.close();
  });

  const get = (path: string, correlationId?: string) =>
    fetch(`${api.url}${path}`, {
      headers: correlationId === undefined ? {} : { 'X-Correlation-Id': correlationId },
    });

  it('FUND-41 puts the id of the request in every record, across waits and concurrent requests', async () => {
    const numbers = Array.from({ length: 30 }, (_, index) => index);

    await Promise.all(
      numbers.map((number) =>
        fetch(`${api.url}/api/v1/steps/${number}`, {
          method: 'POST',
          headers: { 'X-Correlation-Id': `request-${number}`, 'Content-Type': 'application/json' },
          // The first requests to arrive are the last to finish.
          body: JSON.stringify({ delay: 100 - number * 3 }),
        }),
      ),
    );
    await sleep(50);

    for (const number of numbers) {
      const messages = api
        .logs()
        .filter(({ correlationId }) => correlationId === `request-${number}`)
        .map(({ msg }) => msg);
      expect(messages).toEqual([
        `first ${number}`,
        `second ${number}`,
        `third ${number}`,
        'request completed',
      ]);
    }
    expect(api.logs()).toHaveLength(numbers.length * 4);
  });

  it('FUND-42 returns the received id in the response', async () => {
    const response = await get(`/api/v1/orders/${TOKEN}`, 'Abc-123');

    expect(response.headers.get('X-Correlation-Id')).toBe('Abc-123');
  });

  it('FUND-42 returns a new id, the same as in the log, when none was received', async () => {
    const first = await get(`/api/v1/orders/${TOKEN}`);
    const second = await get('/api/v1/missing');

    const ids = [first, second].map((response) => response.headers.get('X-Correlation-Id'));
    expect(ids[0]).toMatch(UUID);
    expect(ids[1]).toMatch(UUID);
    expect(ids[0]).not.toBe(ids[1]);
    for (const id of ids) {
      await api.waitForLog((record) => isRequestEnd(record) && record.correlationId === id);
    }
  });

  it('FUND-42 returns the id when the body cannot be read', async () => {
    const response = await fetch(`${api.url}/api/v1/steps/1`, {
      method: 'POST',
      headers: { 'X-Correlation-Id': 'broken-body', 'Content-Type': 'application/json' },
      body: '{',
    });

    expect(response.status).toBe(400);
    expect(response.headers.get('X-Correlation-Id')).toBe('broken-body');
    expect(await api.waitForLog(isRequestEnd)).toMatchObject({
      correlationId: 'broken-body',
      statusCode: 400,
    });
  });

  it('FUND-44 keeps an id of 64 characters', async () => {
    const id = 'a'.repeat(64);

    const response = await get(`/api/v1/orders/${TOKEN}`, id);

    expect(response.headers.get('X-Correlation-Id')).toBe(id);
    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ correlationId: id });
  });

  it.each([
    ['65 characters', 'a'.repeat(65)],
    ['an underscore', 'abc_123'],
    ['a space', 'abc 123'],
    ['an accent', 'coraçao'],
    ['JSON', '{"a":1}'],
    ['nothing', ''],
  ])('FUND-44 replaces an id with %s', async (_case, id) => {
    const response = await get(`/api/v1/orders/${TOKEN}`, id);

    const returned = response.headers.get('X-Correlation-Id');
    expect(returned).toMatch(UUID);
    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ correlationId: returned });
    if (id) expect(api.rawLogs()).not.toContain(id);
  });

  it('FUND-45 records the method, the route, the status and the duration, and nothing else', async () => {
    await get(`/api/v1/slow/${TOKEN}?email=maria@example.com`, 'slow-1');

    const record = await api.waitForLog(isRequestEnd);
    expect(record).toEqual({
      time: expect.any(String),
      level: 'info',
      name: 'api',
      msg: 'request completed',
      correlationId: 'slow-1',
      method: 'GET',
      route: '/api/v1/slow/:token',
      statusCode: 200,
      durationMs: expect.any(Number),
    });
    expect(record.durationMs).toBeGreaterThanOrEqual(295);
    expect(record.durationMs).toBeLessThan(2_000);
  });

  it('FUND-45 records the status chosen by the route', async () => {
    await fetch(`${api.url}/api/v1/steps/1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"delay":0}',
    });

    expect(await api.waitForLog(isRequestEnd)).toMatchObject({
      method: 'POST',
      route: '/api/v1/steps/:number',
      statusCode: 202,
    });
  });

  it.each([
    ['is not valid JSON', 400, 'BAD_REQUEST', 'application/json', '{'],
    [
      'is too large',
      413,
      'PAYLOAD_TOO_LARGE',
      'application/json',
      JSON.stringify('a'.repeat(200_000)),
    ],
    [
      'has an unknown charset',
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'application/json; charset=unknown',
      '{}',
    ],
    [
      'has too many form fields',
      413,
      'PAYLOAD_TOO_LARGE',
      'application/x-www-form-urlencoded',
      'a=&'.repeat(2_000),
    ],
  ])(
    'FUND-45 records the pattern of the route when the body %s',
    async (_case, status, code, contentType, body) => {
      const response = await fetch(`${api.url}/api/v1/steps/${TOKEN}`, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body,
      });

      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({ code });
      expect(await api.waitForLog(isRequestEnd)).toMatchObject({
        method: 'POST',
        route: '/api/v1/steps/:number',
        statusCode: status,
      });
      // The route did not run.
      expect(api.logs()).toHaveLength(1);
      expect(api.rawLogs()).not.toContain(TOKEN);
    },
  );

  it('FUND-47 records the pattern of a route whose address has a token', async () => {
    await get(`/api/v1/orders/${TOKEN}?token=${TOKEN}`);

    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ route: '/api/v1/orders/:token' });
    expect(api.rawLogs()).not.toContain(TOKEN);
  });

  it.each([
    ['inside the prefix', 'GET', `/api/v1/missing/${TOKEN}`],
    ['outside the prefix', 'GET', `/orders/${TOKEN}`],
    ['with another method', 'DELETE', `/api/v1/orders/${TOKEN}`],
  ])(
    'FUND-47 hides the address of a route that does not exist: %s',
    async (_case, method, path) => {
      const response = await fetch(`${api.url}${path}`, { method });

      expect(response.status).toBe(404);
      expect(await api.waitForLog(isRequestEnd)).toMatchObject({
        method,
        route: 'unmatched',
        statusCode: 404,
      });
      expect(api.rawLogs()).not.toContain(TOKEN);
    },
  );

  it('FUND-47 hides the address of a route that does not exist when the body is broken', async () => {
    const response = await fetch(`${api.url}/api/v1/missing/${TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });

    expect(response.status).toBe(404);
    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ route: 'unmatched' });
    expect(api.rawLogs()).not.toContain(TOKEN);
  });

  it('FUND-47 hides an address that cannot be decoded', async () => {
    const response = await get(`/api/v1/orders/${TOKEN}%E0%A4%A`);

    expect(response.status).toBe(400);
    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ statusCode: 400 });
    expect(api.rawLogs()).not.toContain(TOKEN);
  });

  it('FUND-47 hides the address when the client gives up before the response', async () => {
    const abort = new AbortController();
    const pending = fetch(`${api.url}/api/v1/slow/${TOKEN}`, {
      signal: abort.signal,
      headers: { 'X-Correlation-Id': 'given-up' },
    });
    setTimeout(() => abort.abort(), 100);
    await expect(pending).rejects.toThrow();

    const record = await api.waitForLog(isRequestEnd);
    // The client got no status, so none is recorded.
    expect(record).toEqual({
      time: expect.any(String),
      level: 'info',
      name: 'api',
      msg: 'request aborted',
      correlationId: 'given-up',
      method: 'GET',
      route: '/api/v1/slow/:token',
      durationMs: expect.any(Number),
    });
    await sleep(300);
    expect(api.logs().filter(isRequestEnd)).toHaveLength(1);
    expect(api.rawLogs()).not.toContain(TOKEN);
  });

  it('FUND-47 hides the address and the body when the client gives up while sending', async () => {
    const upload = request(`${api.url}/api/v1/steps/${TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': '1000' },
    });
    upload.on('error', () => undefined);
    upload.write(`{"token":"${TOKEN}`);
    await sleep(100);
    upload.destroy();

    expect(await api.waitForLog(isRequestEnd)).toMatchObject({ method: 'POST' });
    expect(api.rawLogs()).not.toContain(TOKEN);
  });
});
