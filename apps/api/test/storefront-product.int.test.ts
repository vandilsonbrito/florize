import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, JPG, PNG, type Product } from './catalog-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

describe('one product of a store, read by anyone', () => {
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

  const visit = (id: string, slug = 'loja-a') =>
    catalog.api.send('GET', `/stores/${slug}/products/${id}`);

  /** The answer as it arrives, without what differs in every request. */
  async function rawVisit(id: string) {
    const response = await fetch(`${catalog.api.app.url}/api/v1/stores/loja-a/products/${id}`);
    const headers = [...response.headers].filter(
      ([name]) => !['date', 'x-correlation-id'].includes(name),
    );
    return { status: response.status, headers, body: await response.text() };
  }

  it('VITR-18 VITR-19 gives the fields of the page, with the large photos in order', async () => {
    const first = await catalog.uploadPhoto(PNG);
    const second = await catalog.uploadPhoto(JPG);
    const created = await catalog.create({ photoIds: [first, second] });
    const { id } = created.body as Product;
    // The order of the store, and not the one in which the files arrived.
    await catalog.update(id, { photoIds: [second, first] });

    const answer = await visit(id);

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      id,
      name: 'Buquê de astromélias',
      description: 'Astromélias em rosa.',
      priceCents: 18900,
      photos: [
        { id: second, url: expect.any(String) },
        { id: first, url: expect.any(String) },
      ],
    });
    const { photos } = answer.body as Product;
    const paths = photos.map(({ url }) => new URL(url).pathname.split('/').at(-1));
    expect(paths).toEqual([second, first]);
    const opened = await fetch(photos[1]!.url);
    expect(Buffer.from(await opened.arrayBuffer())).toEqual(PNG);
  });

  it('VITR-19 answers a product without description with none', async () => {
    const { id } = await catalog.createProduct({ description: '' });

    const answer = await visit(id);

    expect(answer.body).toMatchObject({ id, description: null });
  });

  it('VITR-15 VITR-16 answers the same 404 for every product that is not on sale here', async () => {
    const off = await catalog.createProduct();
    const archived = await catalog.createProduct();
    const ofB = await catalog.createProduct({}, 1, catalog.ownerOfB);
    await catalog.setAvailability(off.id, { isAvailable: false });
    await catalog.requestArchive(archived.id);
    expect((await visit(ofB.id, 'loja-b')).status).toBe(200);

    const unknown = await rawVisit(randomUUID());
    const others = [off.id, archived.id, ofB.id, 'rosas'];

    expect(unknown.status).toBe(404);
    expect(JSON.parse(unknown.body)).toEqual(NOT_FOUND);
    for (const id of others) expect(await rawVisit(id), id).toEqual(unknown);
  });
});
