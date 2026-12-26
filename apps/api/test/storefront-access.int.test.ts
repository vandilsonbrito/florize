import { request } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, type Product } from './catalog-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

describe('the storefront of one store', () => {
  let catalog: CatalogApi;
  let ofA: Product;
  let ofB: Product;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(async () => {
    await catalog.reset();
    await catalog.publish(catalog.stores.a);
    await catalog.publish(catalog.stores.b);
    ofA = await catalog.createProduct({ name: 'Rosas de A' });
    ofB = await catalog.createProduct({ name: 'Girassóis de B' }, 1, catalog.ownerOfB);
    catalog.api.app.clearLogs();
  });

  afterAll(async () => {
    await catalog?.stop();
  });

  /** With `node:http`, because `fetch` sends no body in a `GET`. */
  const visit = (path: string, headers: Record<string, string> = {}, body = '') =>
    new Promise<{ status: number; text: string }>((resolve, reject) => {
      const url = `${catalog.api.app.url}/api/v1/stores/${path}`;
      const length = { 'Content-Length': String(Buffer.byteLength(body)) };
      request(url, { headers: { ...headers, ...(body && length) } }, (response) => {
        let text = '';
        response.on('data', (chunk) => (text += chunk));
        response.on('end', () => resolve({ status: response.statusCode!, text }));
      })
        .on('error', reject)
        .end(body);
    });

  /** The three routes of a store, asking for a product of store A. */
  const routes = () => [
    'loja-a',
    'loja-a/products',
    `loja-a/products?ids=${ofA.id},${ofB.id}`,
    `loja-a/products/${ofA.id}`,
  ];

  it('VITR-13 VITR-15 VITR-18 shows nothing of another store by the address of this one', async () => {
    for (const path of routes()) {
      const { status, text } = await visit(path);

      expect(status, path).toBe(200);
      for (const value of [catalog.stores.b, ofB.id, ofB.name, ofB.photos[0]!.id]) {
        expect(text, path).not.toContain(value);
      }
    }
    for (const path of [`loja-a/products/${ofB.id}`, `loja-a/products?ids=${ofB.id}`]) {
      expect((await visit(path)).text, path).not.toContain(ofB.name);
    }
  });

  it('VITR-17 takes the store from the address, whatever else the request says', async () => {
    const b = catalog.stores.b;
    const asB = { tenantId: b, storeId: b, slug: 'loja-b' };
    const headers = {
      'X-Tenant-Id': b,
      'X-Store-Slug': 'loja-b',
      'Content-Type': 'application/json',
    };
    const query = new URLSearchParams(asB).toString();

    for (const path of routes()) {
      const expected = await visit(path);
      const separator = path.includes('?') ? '&' : '?';

      const told = await visit(`${path}${separator}${query}`, headers, JSON.stringify(asB));

      expect(told.status, path).toBe(200);
      // Without the signature, which may change with the hour.
      const unsigned = (text: string) => text.replaceAll(/\?X-Amz-[^"]+/g, '');
      expect(unsigned(told.text), path).toBe(unsigned(expected.text));
    }
  });

  it('VITR-50 closes every route on the request after unpublishing', async () => {
    for (const path of routes()) expect((await visit(path)).status, path).toBe(200);

    await catalog.api.send('PUT', '/store/publication', {
      cookie: catalog.owner.cookie,
      body: { isPublished: false },
    });

    for (const path of routes()) {
      const { status, text } = await visit(path);
      expect([status, JSON.parse(text)], path).toEqual([404, NOT_FOUND]);
    }
    expect((await visit('loja-b/products')).status).toBe(200);
  });

  it('VITR-54 records a failed read with the correlation id, and nothing of the cart', async () => {
    const answers = [];
    await catalog.api.database.shutDown();
    try {
      for (const [index, path] of routes().entries()) {
        answers.push(await visit(path, { 'X-Correlation-Id': `read-${index}` }));
      }
    } finally {
      await catalog.api.database.startAgain();
    }

    expect(answers.map(({ status }) => status)).toEqual([503, 503, 503, 503]);
    for (const [index] of routes().entries()) {
      const record = await catalog.api.app.waitForLog(
        ({ level, correlationId }) => level === 'error' && correlationId === `read-${index}`,
      );
      expect(record.err).toMatchObject({ type: expect.any(String), stack: expect.any(String) });
    }
    const logs = catalog.api.app.rawLogs();
    for (const value of [ofA.id, ofB.id, 'ids=', 'X-Amz-']) expect(logs).not.toContain(value);
  });
});
