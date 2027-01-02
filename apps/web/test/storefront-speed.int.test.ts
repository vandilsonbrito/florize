import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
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
// Real photographs, sent through what the panel does to them before the list shows them.
const PHOTOS = ['anemonas', 'astromelias-coral', 'astromelias-mistas', 'cravos', 'zinias'];
const PREPARE = new URL('../src/app/painel/produtos/prepare-photo.ts', import.meta.url);

/** The small copy that `preparePhoto` makes of each photograph, run by the browser as it is. */
async function makeCopies(browser: Browser, web: string): Promise<Buffer[]> {
  const page = await browser.newPage();
  // An address of this machine, where the browser computes the hash of a file.
  await page.goto(`${web}/healthz`);
  const code = stripTypeScriptTypes(await readFile(PREPARE, 'utf8'));
  await page.addScriptTag({
    type: 'module',
    content: `${code}\nwindow.preparePhoto = preparePhoto;`,
  });
  await page.waitForFunction(() => 'preparePhoto' in window);

  const copies: Buffer[] = [];
  for (const name of PHOTOS) {
    const photo = await readFile(
      new URL(`../../../docs/design/fotos/${name}.jpg`, import.meta.url),
    );
    const copy = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const result = await window.preparePhoto(new File([bytes], 'foto.jpg'));
      if ('error' in result) throw new Error(result.error);
      const small = new Uint8Array(await result.small.file.arrayBuffer());
      return btoa(Array.from(small, (byte) => String.fromCharCode(byte)).join(''));
    }, photo.toString('base64'));
    copies.push(Buffer.from(copy, 'base64'));
  }
  await page.close();
  return copies;
}

/** Serves the copies from an address of their own, as the file storage does. */
async function startPhotos(files: Buffer[]): Promise<{ url: string; server: Server }> {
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
    await api.start();
    const web = await startWeb({ API_URL: api.url });
    // Lighthouse drives the same browser through this port.
    debuggingPort = await findFreePort();
    browser = await chromium.launch({ args: [`--remote-debugging-port=${debuggingPort}`] });
    photos = await startPhotos(await makeCopies(browser, web));
    // A copy of a photograph stands for the logo, the heaviest that a logo gets.
    api.stores.get(SLUG)!.logoUrl = `${photos.url}/${ARRANGEMENTS}`;
    api.stores.get(SLUG)!.products = Array.from({ length: ARRANGEMENTS }, (_, index) =>
      product(`arranjo-${index}`, `Arranjo ${index + 1}`, {
        photos: [{ id: `photo-${index}`, url: `${photos.url}/${index}` }],
      }),
    );
    page = `${web}/loja/${SLUG}`;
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
      // The slow phone and network are applied while the page loads: estimated afterwards,
      // the time of the same page went from 1.7 to 2.7 seconds.
      throttlingMethod: 'devtools',
    });
    return result!.lhr.audits['largest-contentful-paint']!.numericValue!;
  }

  it(
    'MARC-79 VITR-56 opens the page of a store with a logo within 2.5 seconds',
    { timeout: 180_000 },
    async () => {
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
    },
  );
});

declare global {
  interface Window {
    preparePhoto: typeof import('../src/app/painel/produtos/prepare-photo').preparePhoto;
  }
}
