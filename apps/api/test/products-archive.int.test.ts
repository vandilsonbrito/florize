import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi } from './catalog-api.js';

interface Row {
  id: string;
  name: string;
  price_cents: number;
  is_available: boolean;
  archived_at: string | null;
}

describe('archiving a product', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  const rowOf = async (id: string) =>
    (await catalog.snapshot())
      .products!.map((row) => JSON.parse(row) as Row)
      .find((row) => row.id === id)!;

  it('PROD-47 takes the product out of the list, the search, the form and the counts', async () => {
    const { id } = await catalog.createProduct({ name: 'Zínias' });
    await catalog.createProduct({ name: 'Rosas' });

    const answer = await catalog.requestArchive(id);

    expect([answer.status, answer.text]).toEqual([204, '']);
    for (const path of ['/products', '/products?search=zinias']) {
      const list = await catalog.api.send('GET', path, { cookie: catalog.owner.cookie });
      expect(list.text, path).not.toContain(id);
      expect(list.body).toMatchObject({ summary: { total: 1, onSale: 1 } });
    }
    expect((await catalog.read(id)).status).toBe(404);
  });

  it('PROD-50 keeps the name, the price and the photos, and changes nothing else', async () => {
    const { id } = await catalog.createProduct({}, 2);
    const before = await catalog.snapshot();
    const previous = await rowOf(id);

    await catalog.requestArchive(id);

    const after = await catalog.snapshot();
    expect(await rowOf(id)).toEqual({
      ...previous,
      is_available: false,
      archived_at: expect.any(String),
    });
    // The photos, and every other table, are as they were.
    expect({ ...after, products: [] }).toEqual({ ...before, products: [] });
  });

  it('PROD-52 answers success twice, and keeps the date of the first', async () => {
    const { id } = await catalog.createProduct();
    await catalog.requestArchive(id);
    const first = (await rowOf(id)).archived_at;

    const again = await Promise.all([catalog.requestArchive(id), catalog.requestArchive(id)]);

    expect(again.map(({ status }) => status)).toEqual([204, 204]);
    expect((await rowOf(id)).archived_at).toBe(first);
  });

  it('PROD-51 refuses to edit, to create again and to turn on an archived product', async () => {
    const { id } = await catalog.createProduct();
    await catalog.requestArchive(id);
    const before = await catalog.snapshot();

    const answers = [
      await catalog.update(id),
      await catalog.create({ id }),
      await catalog.setAvailability(id, { isAvailable: true }),
    ];

    for (const answer of answers) {
      expect(answer.status).toBe(409);
      expect(answer.body).toMatchObject({ code: 'PRODUCT_ARCHIVED' });
    }
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-44 answers 404 for a product that is not there', async () => {
    for (const id of [randomUUID(), 'abc']) {
      expect((await catalog.requestArchive(id)).status).toBe(404);
    }
  });
});
