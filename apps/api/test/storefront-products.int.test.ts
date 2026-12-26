import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi, JPG, PNG } from './catalog-api.js';

interface Item {
  id: string;
  name: string;
  priceCents: number;
  photoUrl: string;
}

interface Listed {
  items: Item[];
  page: number;
  pageSize: number;
  totalItems: number;
}

describe('what a store sells, read by anyone', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(async () => {
    await catalog.reset();
    await catalog.publish(catalog.stores.a);
    await catalog.publish(catalog.stores.b);
  });

  afterAll(async () => {
    await catalog?.stop();
  });

  const visit = (query = '', slug = 'loja-a') =>
    catalog.api.send('GET', `/stores/${slug}/products${query}`);

  const list = async (query = '') => (await visit(query)).body as Listed;

  const names = ({ items }: Listed) => items.map(({ name }) => name);

  it('VITR-03 VITR-05 lists those on sale in the store, from the newest to the oldest', async () => {
    const products = [];
    for (const name of ['Rosas', 'Desligado', 'Lírios', 'Arquivado', 'Cravos']) {
      products.push(await catalog.createProduct({ name }));
    }
    await catalog.createProduct({ name: 'Sem foto' }, 0);
    await catalog.createProduct({ name: 'Girassóis de B' }, 1, catalog.ownerOfB);
    await catalog.setAvailability(products[1]!.id, { isAvailable: false });
    await catalog.requestArchive(products[3]!.id);

    const found = await list();

    expect(names(found)).toEqual(['Cravos', 'Lírios', 'Rosas']);
    expect(found).toMatchObject({ page: 1, pageSize: 24, totalItems: 3 });
  });

  it('VITR-04 VITR-18 gives only the id, the name, the price and the small main photo', async () => {
    const main = await catalog.uploadPhoto(JPG, catalog.owner, PNG);
    const other = await catalog.uploadPhoto();
    const { body } = await catalog.create({ photoIds: [main, other] });

    const { items } = await list();

    expect(items).toEqual([
      {
        id: (body as Item).id,
        name: 'Buquê de astromélias',
        priceCents: 18900,
        photoUrl: expect.any(String),
      },
    ]);
    const { photoUrl } = items[0]!;
    expect(new URL(photoUrl).pathname).toMatch(new RegExp(`/${catalog.stores.a}/${main}-small$`));
    const opened = await fetch(photoUrl);
    expect(Buffer.from(await opened.arrayBuffer())).toEqual(PNG);
  });

  it('VITR-11 answers an empty list for a store with nothing on sale', async () => {
    const found = await list();

    expect(found).toEqual({ items: [], page: 1, pageSize: 24, totalItems: 0 });
  });

  it('VITR-57 gives the 24 newest, and says how many there are', async () => {
    await catalog.seedOnSale(catalog.stores.a, 25);

    const found = await list();

    expect(found.items).toHaveLength(24);
    expect(found.totalItems).toBe(25);
    expect(names(found)[0]).toBe('Arranjo 1');
    expect(names(await list('?page=2'))).toEqual(['Arranjo 25']);
  });

  it('VITR-58 repeats none between pages, even with the same date', async () => {
    await catalog.seedOnSale(catalog.stores.a, 20);
    await catalog.asSuperuser((client) =>
      client.query("UPDATE products SET created_at = '2027-05-07T12:00:00Z'"),
    );

    const pages = [];
    for (const page of [1, 2, 3]) pages.push(await list(`?page=${page}&pageSize=7`));

    const ids = pages.flatMap(({ items }) => items.map(({ id }) => id));
    expect(ids).toHaveLength(20);
    expect(ids).toEqual([...ids].sort().reverse());
    expect(new Set(ids).size).toBe(20);
  });

  it('VITR-52 gives no more than 100 in a page', async () => {
    await catalog.seedOnSale(catalog.stores.a, 101);

    const found = await list('?pageSize=500');

    expect(found.items).toHaveLength(100);
    expect(found).toMatchObject({ pageSize: 100, totalItems: 101 });
  });

  it('VITR-04 asks the database the same number of times for 1 product and for 100', async () => {
    const countQueries = async () => {
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      const found = await list('?pageSize=100');
      // Read before restoring, which forgets the calls.
      const queries = spy.mock.calls.length;
      spy.mockRestore();
      return { products: found.items.length, queries };
    };
    await catalog.seedOnSale(catalog.stores.a, 1);
    const one = await countQueries();
    await catalog.seedOnSale(catalog.stores.a, 99);

    const hundred = await countQueries();

    expect([one.products, hundred.products]).toEqual([1, 100]);
    expect(one.queries).toBeGreaterThan(0);
    expect(hundred.queries).toBe(one.queries);
  });
});
