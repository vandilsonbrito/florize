import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import lighthouse from 'lighthouse';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findFreePort } from '../../api/test/free-port';
import { killProcesses } from '../../api/test/processes';
import { FakeApi } from './fake-api';
import { product } from './fake-products';
import { SLUG } from './fake-storefront';
import { startWeb } from './web-server';

const LIMIT_MS = 2_500;
const RUNS = 3;
const ARRANGEMENTS = 24;
// Real photographs, none smaller than the copy that the panel makes for the list.
const PHOTOS = ['anemonas', 'astromelias-coral', 'astromelias-mistas', 'cravos', 'zinias'];

/** Serves the photos from an address of their own, as the file storage does. */
async function startPhotos(): Promise<{ url: string; server: Server }> {
  const files = await Promise.all(
    PHOTOS.map((name) =>
      readFile(new URL(`../../../docs/design/fotos/${name}.jpg`, import.meta.url)),
    ),
  );
  const server = createServer((request, response) => {
    const index = Number(request.url!.slice(1));
    response.writeHead(200, { 'Content-Type': 'image/jpeg' });
    response.end(files[index % files.length]);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}`, server };
}

describe('how fast the page of a store opens', () => {
  const api = new FakeApi();
  let photos: Awaited<ReturnType<typeof startPhotos>>;
  let browser: Browser;
  let debuggingPort: number;
  let page: string;

  beforeAll(async () => {
    [photos] = await Promise.all([startPhotos(), api.start()]);
    api.stores.get(SLUG)!.products = Array.from({ length: ARRANGEMENTS }, (_, index) =>
      product(`arranjo-${index}`, `Arranjo ${index + 1}`, {
        photos: [{ id: `photo-${index}`, url: `${photos.url}/${index}` }],
      }),
    );
    page = `${await startWeb({ API_URL: api.url })}/loja/${SLUG}`;
    // Lighthouse drives the same browser through this port.
    debuggingPort = await findFreePort();
    browser = await chromium.launch({ args: [`--remote-debugging-port=${debuggingPort}`] });
  });

  afterAll(async () => {
    await browser?.close();
    killProcesses();
    api.stop();
    photos?.server.close();
  });

  /** The largest contentful paint, with the phone and the slow network that Lighthouse assumes. */
  async function measure(): Promise<number> {
    const result = await lighthouse(page, {
      port: debuggingPort,
      onlyCategories: ['performance'],
      logLevel: 'error',
    });
    return result!.lhr.audits['largest-contentful-paint']!.numericValue!;
  }

  it('VITR-56 opens the page of a store within 2.5 seconds', { timeout: 180_000 }, async () => {
    // A page that failed to load its arrangements would be fast, and would prove nothing.
    const opened = await browser.newPage();
    await opened.goto(page);
    await expect.poll(() => opened.locator('#arranjos img').count()).toBe(ARRANGEMENTS);
    await opened.close();

    const times: number[] = [];
    for (let run = 0; run < RUNS; run++) times.push(await measure());

    console.log(`LCP of each run, in ms: ${times.map(Math.round).join(', ')}`);
    const median = times.toSorted((a, b) => a - b)[Math.floor(RUNS / 2)];
    expect(median).toBeLessThanOrEqual(LIMIT_MS);
  });
});
