import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { toSearchName } from '../src/catalog/search-name.js';
import { CatalogApi, type Product } from './catalog-api.js';
import { STORAGE_CREDENTIALS } from './seaweedfs.js';
import type { Person } from './store-api.js';

interface ProductPage {
  items: {
    id: string;
    name: string;
    priceCents: number;
    isAvailable: boolean;
    photoCount: number;
    photoUrl: string | null;
  }[];
  page: number;
  pageSize: number;
  totalItems: number;
  summary: { total: number; onSale: number };
}

describe('the list of products', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await catalog?.stop();
  });

  /** Products without photos, written directly: the newest is the last. */
  async function insert(names: string[], tenantId = catalog.stores.a): Promise<void> {
    await catalog.asSuperuser((client) =>
      client.query(
        `INSERT INTO products
           (tenant_id, id, name, search_name, price_cents, is_available, created_at)
         SELECT $1, gen_random_uuid(), name, search, 100, false,
                now() + position * interval '1 millisecond'
         FROM unnest($2::text[], $3::text[]) WITH ORDINALITY AS t(name, search, position)`,
        [tenantId, names, names.map(toSearchName)],
      ),
    );
  }

  const list = (query = '', person: Person = catalog.owner) =>
    catalog.api.send('GET', `/products${query}`, { cookie: person.cookie });
  const readList = async (query = '') => (await list(query)).body as ProductPage;
  const names = async (query = '') => (await readList(query)).items.map(({ name }) => name);
  const search = (text: string) => names(`?search=${encodeURIComponent(text)}`);
  const numbered = (count: number) => Array.from({ length: count }, (_, i) => `Arranjo ${i + 1}`);

  it('PROD-64 gives each product its number of photos and the first one, or none', async () => {
    const without = await catalog.createProduct({ name: 'Sem foto' }, 0);
    const withPhotos = await catalog.createProduct({ name: 'Com fotos' }, 2);

    const answer = await list();

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      items: [
        {
          id: withPhotos.id,
          name: 'Com fotos',
          priceCents: 18900,
          isAvailable: true,
          photoCount: 2,
          photoUrl: expect.stringContaining(`/${withPhotos.photos[0]!.id}?`),
        },
        {
          id: without.id,
          name: 'Sem foto',
          priceCents: 18900,
          isAvailable: false,
          photoCount: 0,
          photoUrl: null,
        },
      ],
      page: 1,
      pageSize: 20,
      totalItems: 2,
      summary: { total: 2, onSale: 1 },
    });
  });

  it('PROD-40 lets staff read the list, and nobody without a session', async () => {
    await insert(['Lírios']);

    expect((await list('', catalog.staff)).status).toBe(200);
    expect((await catalog.api.send('GET', '/products')).status).toBe(401);
  });

  it('PROD-44 lists and counts only the products of the store of the session', async () => {
    await insert(['Da loja A']);
    await insert(['Da loja B'], catalog.stores.b);

    const answer = await readList();

    expect(answer.items.map(({ name }) => name)).toEqual(['Da loja A']);
    expect([answer.totalItems, answer.summary.total]).toEqual([1, 1]);
  });

  it('PROD-49 leaves archived products out of the list, the search and the counts', async () => {
    const archived = await catalog.createProduct({ name: 'Zínias' });
    await insert(['Rosas']);
    await catalog.archive(archived.id);

    expect(await names()).toEqual(['Rosas']);
    expect(await search('zinia')).toEqual([]);
    expect((await readList()).summary).toEqual({ total: 1, onSale: 0 });
  });

  it('PROD-53 finds a name by any part of it, ignoring accents and upper case', async () => {
    await insert(['Zínias do campo', 'Buquê de rosas']);

    for (const text of ['zinia', 'ZÍNIAS', 'do cam', 'Zinias do Campo']) {
      expect(await search(text), text).toEqual(['Zínias do campo']);
    }
    expect(await search('')).toEqual(['Buquê de rosas', 'Zínias do campo']);
    expect(await search('orquídea')).toEqual([]);
  });

  it('PROD-53 reads %, _ and \\ as common text', async () => {
    await insert(['100% rosas', 'kit_festa', 'barra \\ invertida', 'Lírios']);

    expect(await search('%')).toEqual(['100% rosas']);
    expect(await search('_')).toEqual(['kit_festa']);
    expect(await search('\\')).toEqual(['barra \\ invertida']);
    expect(await search('0% r')).toEqual(['100% rosas']);
    expect(await search('L%s')).toEqual([]);
  });

  it('PROD-31 counts the whole store whatever the search and the page', async () => {
    await catalog.createProduct({ name: 'Zínias' });
    await insert(numbered(21));

    for (const query of ['', '?page=2', '?search=zinias', '?search=nada']) {
      expect((await readList(query)).summary, query).toEqual({ total: 22, onSale: 1 });
    }
    expect((await readList('?search=zinias')).totalItems).toBe(1);
  });

  it('PROD-56 gives 20 products a page, from the newest to the oldest', async () => {
    await insert(numbered(21));

    const first = await readList();
    const second = await readList('?page=2');

    expect(first.items.map(({ name }) => name)).toEqual(numbered(21).reverse().slice(0, 20));
    expect([first.pageSize, first.totalItems]).toEqual([20, 21]);
    expect(second.items.map(({ name }) => name)).toEqual(['Arranjo 1']);
  });

  it('PROD-79 repeats and loses nothing between pages of products of the same date', async () => {
    await insert(numbered(7));
    const readPages = async (search = '') => {
      const items = [];
      for (let page = 1; page <= 4; page += 1) {
        items.push(...(await readList(`?page=${page}&pageSize=2${search}`)).items);
      }
      return items;
    };
    // Of different dates: from the newest to the oldest.
    for (const search of ['', '&search=arranjo']) {
      const found = (await readPages(search)).map(({ name }) => name);
      expect(found, search).toEqual(numbered(7).reverse());
    }
    await catalog.asSuperuser((client) => client.query('UPDATE products SET created_at = now()'));

    const ids = (await readPages()).map(({ id }) => id);

    expect(ids).toHaveLength(7);
    expect(ids).toEqual([...new Set(ids)].sort().reverse());
  });

  it('PROD-58 gives at most 100 products when 500 are asked', async () => {
    await insert(numbered(101));

    const answer = await readList('?pageSize=500');

    expect([answer.items.length, answer.pageSize, answer.totalItems]).toEqual([100, 100, 101]);
  });

  it('PROD-56 runs the same number of queries for 1 product as for 100', async () => {
    const count = async () => {
      const spy = vi.spyOn(Client.prototype, 'query');
      const { items } = await readList('?pageSize=100');
      const queries = spy.mock.calls.length;
      spy.mockRestore();
      return { items: items.length, queries };
    };
    await catalog.createProduct({}, 2);
    const one = await count();
    await insert(numbered(99));
    await catalog.asSuperuser((client) =>
      client.query(
        `INSERT INTO product_images (tenant_id, id, product_id, s3_key, position)
         SELECT tenant_id, gen_random_uuid(), id, 'key', 0 FROM products p
         WHERE NOT EXISTS (SELECT 1 FROM product_images i WHERE i.product_id = p.id)`,
      ),
    );

    const hundred = await count();

    expect([one.items, hundred.items]).toEqual([1, 100]);
    expect(one.queries).toBeGreaterThan(0);
    expect(hundred.queries).toBe(one.queries);
  });

  async function isStored(key: string): Promise<boolean> {
    const { S3_BUCKET, S3_REGION, S3_ENDPOINT } = catalog.storage.env;
    const client = new S3Client({
      region: S3_REGION,
      endpoint: S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: STORAGE_CREDENTIALS.AWS_ACCESS_KEY_ID,
        secretAccessKey: STORAGE_CREDENTIALS.AWS_SECRET_ACCESS_KEY,
      },
    });
    const found = await client.send(new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key })).then(
      () => true,
      () => false,
    );
    client.destroy();
    return found;
  }

  it('PROD-29 PROD-84 shows nothing of a photo sent and not saved, and keeps its file', async () => {
    const product = await catalog.createProduct({}, 2);
    const seen = async () => {
      const { items, summary, totalItems } = await readList();
      const { photos } = (await catalog.read(product.id)).body as Product;
      return {
        // Without the signature, which changes with the hour.
        items: items.map((item) => ({ ...item, photoUrl: item.photoUrl?.split('?')[0] })),
        summary,
        totalItems,
        photos: photos.map(({ id }) => id),
      };
    };
    const before = await seen();

    const unsaved = await catalog.uploadPhoto();

    expect(await seen()).toEqual(before);
    expect(await isStored(`${catalog.stores.a}/${unsaved}`)).toBe(true);
  });

  it('PROD-35 counts on sale only with the switch on, a photo and not archived', async () => {
    const products = [];
    for (const name of ['Fica', 'Desligado', 'Sem foto', 'Arquivado']) {
      products.push(await catalog.createProduct({ name }));
    }
    const [, off, bare, archived] = products;
    const onSale = async () => {
      const { items, summary } = await readList();
      const shown = items.filter((item) => item.isAvailable).map((item) => item.name);
      return [summary.onSale, ...shown.sort()];
    };
    expect(await onSale()).toEqual([4, 'Arquivado', 'Desligado', 'Fica', 'Sem foto']);

    await catalog.setAvailability(off!.id, { isAvailable: false });
    expect(await onSale()).toEqual([3, 'Arquivado', 'Fica', 'Sem foto']);

    await catalog.update(bare!.id, { name: 'Sem foto', isAvailable: true, photoIds: [] });
    expect(await onSale()).toEqual([2, 'Arquivado', 'Fica']);

    await catalog.requestArchive(archived!.id);
    expect(await onSale()).toEqual([1, 'Fica']);
  });
});
