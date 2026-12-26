import { randomUUID } from 'node:crypto';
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

  const ids = (products: { id: string }[]) => products.map(({ id }) => id);

  const check = (asked: string[], rest = '') => visit(`?ids=${asked.join(',')}${rest}`);

  it('VITR-80 VITR-84 answers those of the cart still on sale here, with the price of now', async () => {
    const kept = await catalog.createProduct({ name: 'Rosas' });
    const off = await catalog.createProduct({ name: 'Desligado' });
    const archived = await catalog.createProduct({ name: 'Arquivado' });
    const ofB = await catalog.createProduct({ name: 'De B' }, 1, catalog.ownerOfB);
    await catalog.createProduct({ name: 'Fora do carrinho' });
    await catalog.update(kept.id, {
      name: 'Rosas',
      priceCents: 100,
      photoIds: ids(kept.photos),
    });
    await catalog.setAvailability(off.id, { isAvailable: false });
    await catalog.requestArchive(archived.id);

    const answer = await check([...ids([kept, off, archived, ofB]), randomUUID()]);

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      items: [{ id: kept.id, name: 'Rosas', priceCents: 100 }],
      totalItems: 1,
    });
  });

  it('VITR-80 answers all of 20, the arrangements of one order', async () => {
    await catalog.seedOnSale(catalog.stores.a, 22);
    const asked = ids((await list()).items).slice(0, 20);

    // In capitals too: an id has one spelling in the database.
    const found = (await check(asked.map((id) => id.toUpperCase()))).body as Listed;

    expect(ids(found.items)).toEqual(asked);
    expect(found).toMatchObject({ page: 1, pageSize: 24, totalItems: 20 });
  });

  it('VITR-80 keeps the meaning of page and pageSize', async () => {
    await catalog.seedOnSale(catalog.stores.a, 5);
    const all = ids((await list()).items);

    const found = (await check(all.slice(0, 3), '&page=2&pageSize=2')).body as Listed;

    expect(ids(found.items)).toEqual(all.slice(2, 3));
    expect(found).toMatchObject({ page: 2, pageSize: 2, totalItems: 3 });
  });

  it.each([
    ['21 ids', () => Array.from({ length: 21 }, randomUUID).join(','), 'ids', 'TOO_MANY'],
    ['a malformed id', () => `${randomUUID()},rosas`, 'ids.1', 'INVALID'],
    ['no id at all', () => '', 'ids.0', 'INVALID'],
    ['the parameter twice', () => `${randomUUID()}&ids=${randomUUID()}`, 'ids', 'INVALID'],
  ])('VITR-80 answers 422 to %s', async (_case, asked, path, code) => {
    const answer = await visit(`?ids=${asked()}`);

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ code: 'VALIDATION_FAILED', fields: [{ path, code }] });
  });

  it.each([
    ['answered', ''],
    ['refused', ',rosas'],
  ])('VITR-46 VITR-54 keeps the ids of a cart out of the log when %s', async (_case, rest) => {
    const { id } = await catalog.createProduct();
    const asked = [id, randomUUID()];
    catalog.api.app.clearLogs();

    await visit(`?ids=${asked.join(',')}${rest}`);

    await catalog.api.app.waitForLog(({ msg }) => msg === 'request completed');
    const logs = catalog.api.app.rawLogs();
    for (const value of [...asked, 'ids=']) expect(logs).not.toContain(value);
  });
});
