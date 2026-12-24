import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { killProcesses, startProcess } from '../../api/test/processes';

const WEB_DIR = fileURLToPath(new URL('..', import.meta.url));
const NEXT = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UP = 'Situação da api: funcionando';
const DOWN = 'Situação da api: fora do ar';

describe('web process', () => {
  const servers: Server[] = [];

  afterEach(() => {
    killProcesses();
    for (const server of servers.splice(0)) {
      server.closeAllConnections();
      server.close();
    }
  });

  async function listen(handler: RequestListener): Promise<string> {
    const server = createServer(handler);
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    return `http://localhost:${(server.address() as AddressInfo).port}`;
  }

  async function findFreePort(): Promise<string> {
    const url = await listen(() => undefined);
    await new Promise((resolve) => servers.pop()?.close(resolve));
    return new URL(url).port;
  }

  /** Starts the compiled web, as in production, and returns its address. */
  async function startWeb(apiUrl: string): Promise<string> {
    const port = await findFreePort();
    const web = startProcess(NEXT, { API_URL: apiUrl }, ['start', WEB_DIR, '-p', port]);
    const url = `http://localhost:${port}`;
    const deadline = Date.now() + 20_000;
    for (;;) {
      const isUp = await fetch(`${url}/healthz`).then(
        (response) => response.ok,
        () => false,
      );
      if (isUp) return url;
      if (Date.now() > deadline || !web.isRunning()) throw new Error(web.output());
      await sleep(100);
    }
  }

  async function openPage(url: string, correlationId?: string) {
    const response = await fetch(url, {
      headers: correlationId === undefined ? {} : { 'X-Correlation-Id': correlationId },
    });
    return { status: response.status, html: await response.text() };
  }

  /** An api that answers and keeps the ids it received. */
  async function startFakeApi() {
    const requests: { url: string | undefined; id: string | string[] | undefined }[] = [];
    const url = await listen((request, response) => {
      requests.push({ url: request.url, id: request.headers['x-correlation-id'] });
      response.setHeader('Content-Type', 'application/json');
      response.end('{"status":"ok","database":"up"}');
    });
    return { url, requests };
  }

  it('FUND-43 makes the api record the id that the web received', async () => {
    const port = await findFreePort();
    // The api answers 503 because nothing listens on port 1. The record is the same.
    const api = startProcess('dist/main.js', {
      DATABASE_URL: 'postgresql://florize_app:test@localhost:1/florize',
      PORT: port,
    });
    await api.waitForLog('api ready');
    const web = await startWeb(`http://localhost:${port}`);

    const { status, html } = await openPage(web, 'from-the-browser-1');

    expect(status).toBe(200);
    expect(html).toContain(DOWN);
    expect(await api.waitForLog('request completed')).toMatchObject({
      correlationId: 'from-the-browser-1',
      route: '/api/v1/health',
      statusCode: 503,
    });
  });

  it('FUND-43 sends a new valid id when the web received none or an invalid one', async () => {
    const api = await startFakeApi();
    const web = await startWeb(api.url);

    const { html } = await openPage(web);
    await openPage(web, 'maria@example.com');
    await openPage(web, 'a'.repeat(65));

    expect(html).toContain(UP);
    expect(api.requests).toHaveLength(3);
    for (const { url, id } of api.requests) {
      expect(url).toBe('/api/v1/health');
      expect(id).toMatch(UUID);
    }
    expect(new Set(api.requests.map(({ id }) => id)).size).toBe(3);
  });

  it('opens the page when the api is off', async () => {
    const web = await startWeb(`http://localhost:${await findFreePort()}`);

    const { status, html } = await openPage(web);

    expect(status).toBe(200);
    expect(html).toContain('<h1>Florize</h1>');
    expect(html).toContain(DOWN);
  });

  it('opens the page when the api accepts the request and never answers', async () => {
    const web = await startWeb(await listen(() => undefined));
    const start = performance.now();

    const { status, html } = await openPage(web);

    expect(status).toBe(200);
    expect(html).toContain('<h1>Florize</h1>');
    expect(html).toContain(DOWN);
    expect(performance.now() - start).toBeLessThan(8_000);
  });
});
