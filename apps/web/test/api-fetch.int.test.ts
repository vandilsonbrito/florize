import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { killProcesses, startProcess } from '../../api/test/processes';
import { startBrowser } from './browser';
import { OWNER, SESSION_HEADER, SIGNED_IN } from './fake-api';
import { startWeb } from './web-server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PATH = '/painel/pedidos';
const DOWN = 'Não foi possível abrir esta página';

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

  async function openPage(url: string, correlationId?: string) {
    const response = await fetch(`${url}${PATH}`, {
      headers: {
        Cookie: SESSION_HEADER,
        ...(correlationId !== undefined && { 'X-Correlation-Id': correlationId }),
      },
    });
    return { status: response.status, html: await response.text() };
  }

  /** An api that answers and keeps the ids it received. */
  async function startFakeApi() {
    const requests: { url: string | undefined; id: string | string[] | undefined }[] = [];
    const url = await listen((request, response) => {
      requests.push({ url: request.url, id: request.headers['x-correlation-id'] });
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(OWNER));
    });
    return { url, requests };
  }

  it('FUND-43 makes the api record the id that the web received', async () => {
    const port = await findFreePort();
    const api = startProcess('dist/main.js', {
      DATABASE_URL: 'postgresql://florize_app:test@localhost:1/florize',
      LINK_TOKEN_SECRET: 'test-only-fake-link-token-secret',
      PAYMENT_PROVIDER: 'simulated',
      S3_BUCKET: 'test-only-bucket',
      S3_REGION: 'us-east-1',
      PORT: String(port),
    });
    await api.waitForLog('api ready');
    const web = await startWeb({ API_URL: `http://localhost:${port}` });

    await openPage(web, 'from-the-browser-1');

    expect(await api.waitForLog('request completed')).toMatchObject({
      correlationId: 'from-the-browser-1',
      route: '/api/v1/me',
      // Its database is off.
      statusCode: 503,
    });
  });

  it('FUND-43 sends a new valid id when the web received none or an invalid one', async () => {
    const api = await startFakeApi();
    const web = await startWeb({ API_URL: api.url });

    const { html } = await openPage(web);
    await openPage(web, 'maria@example.com');
    await openPage(web, 'a'.repeat(65));

    expect(html).toContain('<h1>Pedidos</h1>');
    expect(api.requests).toHaveLength(3);
    for (const { url, id } of api.requests) {
      expect(url).toBe('/api/v1/me');
      expect(id).toMatch(UUID);
    }
    expect(new Set(api.requests.map(({ id }) => id)).size).toBe(3);
  });

  /** Only the browser builds the page of an error. */
  async function readTitle(apiUrl: string): Promise<{ title: string; elapsedMs: number }> {
    const browser = await startBrowser(apiUrl);
    try {
      const start = performance.now();
      const page = await browser.openPage({ ...SIGNED_IN, path: PATH });
      const title = await page.getByRole('heading', { level: 1 }).innerText();
      return { title, elapsedMs: performance.now() - start };
    } finally {
      await browser.stop();
    }
  }

  it('opens the page of an error when the api is off', async () => {
    const { title } = await readTitle(`http://localhost:${await findFreePort()}`);

    expect(title).toBe(DOWN);
  });

  it('opens the page of an error when the api accepts the request and never answers', async () => {
    const { title, elapsedMs } = await readTitle(await listen(() => undefined));

    expect(title).toBe(DOWN);
    expect(elapsedMs).toBeLessThan(8_000);
  });
});
