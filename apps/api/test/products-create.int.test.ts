import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, DATA, JPG, PNG, type Product } from './catalog-api.js';

const INVALID_PHOTO = {
  code: 'VALIDATION_FAILED',
  message: 'Invalid fields',
  fields: [{ path: 'photoIds', code: 'INVALID_PHOTO' }],
};

describe('creation of a product', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  const rows = () =>
    catalog.asSuperuser(async (client) => {
      const { rows: products } = await client.query<Record<string, unknown>>(
        `SELECT p.tenant_id, p.id, p.name, p.search_name, p.description, p.price_cents,
                p.is_available,
                ARRAY(SELECT i.id::text FROM product_images i
                      WHERE i.tenant_id = p.tenant_id AND i.product_id = p.id
                      ORDER BY i.position) AS photos
         FROM products p ORDER BY p.created_at, p.id`,
      );
      return products;
    });

  it('PROD-03 creates one product in the store of the session, on sale with its photo', async () => {
    const id = randomUUID();
    const photoId = await catalog.uploadPhoto();

    const answer = await catalog.create({ id, photoIds: [photoId], name: '  Zínias do CAMPO ' });

    expect(answer.status).toBe(201);
    expect(answer.body).toEqual({
      id,
      name: 'Zínias do CAMPO',
      description: DATA.description,
      priceCents: 18900,
      isAvailable: true,
      photos: [{ id: photoId, url: expect.any(String) }],
    });
    expect(await rows()).toEqual([
      {
        tenant_id: catalog.stores.a,
        id,
        name: 'Zínias do CAMPO',
        search_name: 'zinias do campo',
        description: DATA.description,
        price_cents: 18900,
        is_available: true,
        photos: [photoId],
      },
    ]);
    const [photo] = (answer.body as Product).photos;
    expect(Buffer.from(await (await fetch(photo!.url)).arrayBuffer())).toEqual(JPG);
  });

  it('PROD-76 keeps the photos in the order sent, JPG and PNG', async () => {
    const photoIds = [await catalog.uploadPhoto(PNG), await catalog.uploadPhoto(JPG)];

    const answer = await catalog.create({ photoIds });

    expect((answer.body as Product).photos.map(({ id }) => id)).toEqual(photoIds);
    expect((await rows())[0]?.photos).toEqual(photoIds);
  });

  it('PROD-67 starts a new product as available, unless the switch was turned off', async () => {
    const on = await catalog.createProduct();
    const off = await catalog.createProduct({ isAvailable: false });

    expect([on.isAvailable, off.isAvailable]).toEqual([true, false]);
  });

  it.each([undefined, true])(
    'PROD-73 saves a product without photos as unavailable, with the switch %s',
    async (isAvailable) => {
      const answer = await catalog.create({ isAvailable });

      expect(answer.status).toBe(201);
      expect(answer.body).toMatchObject({ isAvailable: false, photos: [] });
      expect((await rows())[0]).toMatchObject({ is_available: false, photos: [] });
    },
  );

  it('PROD-81 saves an empty description as none', async () => {
    const answer = await catalog.create({ description: '   ' });

    expect(answer.body).toMatchObject({ description: null });
    expect((await rows())[0]).toMatchObject({ description: null });
  });

  it('PROD-71 accepts two products of the same name', async () => {
    await catalog.create();
    const second = await catalog.create();

    expect(second.status).toBe(201);
    expect(await rows()).toHaveLength(2);
  });

  it('PROD-45 ignores a store sent in the body', async () => {
    await catalog.create({ tenantId: catalog.stores.b });

    expect((await rows()).map(({ tenant_id }) => tenant_id)).toEqual([catalog.stores.a]);
  });

  it('PROD-08 keeps one product, with the last data, when the same id is sent twice', async () => {
    const id = randomUUID();
    const first = await catalog.uploadPhoto();
    await catalog.create({ id, photoIds: [first] });
    const second = await catalog.uploadPhoto();

    const answer = await catalog.create({ id, name: 'Zínias', photoIds: [first, second] });

    expect(answer.status).toBe(201);
    expect(await rows()).toMatchObject([{ id, name: 'Zínias', photos: [first, second] }]);
  });

  it('PROD-08 keeps one product when the same id is sent twice at the same time', async () => {
    const photos = [await catalog.uploadPhoto(), await catalog.uploadPhoto()];

    for (let round = 0; round < 20; round += 1) {
      const id = randomUUID();
      // Each round needs photos of its own: the previous one keeps them otherwise.
      await catalog.asSuperuser((client) => client.query('DELETE FROM product_images'));

      const answers = await Promise.all([
        catalog.create({ id, name: 'Primeiro', priceCents: 100, photoIds: [photos[0]] }),
        catalog.create({ id, name: 'Segundo', priceCents: 200, photoIds: [photos[1]] }),
      ]);

      expect(answers.map(({ status }) => status)).toEqual([201, 201]);
      const saved = (await rows()).filter((row) => row.id === id);
      expect(saved).toHaveLength(1);
      expect([
        ['Primeiro', 100, [photos[0]]],
        ['Segundo', 200, [photos[1]]],
      ]).toContainEqual([saved[0]?.name, saved[0]?.price_cents, saved[0]?.photos]);
    }
  });

  it('PROD-51 refuses to create again a product that was archived', async () => {
    const { id } = await catalog.createProduct();
    await catalog.archive(id);
    const before = await catalog.snapshot();

    const answer = await catalog.create({ id, name: 'Zínias' });

    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ code: 'PRODUCT_ARCHIVED' });
    expect(await catalog.snapshot()).toEqual(before);
  });

  it.each([
    ['a text sent as a photo', () => catalog.uploadPhoto(Buffer.from('not an image at all'))],
    ['a photo that was not sent', async () => randomUUID()],
    ['a photo of another store', () => catalog.uploadPhoto(JPG, catalog.ownerOfB)],
  ])('PROD-22 refuses %s, saving nothing', async (_case, upload) => {
    const photoIds = [await catalog.uploadPhoto(), await upload()];
    const before = await catalog.snapshot();

    const answer = await catalog.create({ photoIds });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(INVALID_PHOTO);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it.each([
    ['whose small copy was not sent', () => catalog.uploadPhoto(JPG, catalog.owner, null)],
    ['of which only the small copy was sent', () => catalog.uploadPhoto(null)],
    [
      'whose small copy is a text',
      () => catalog.uploadPhoto(JPG, catalog.owner, Buffer.from('not an image at all')),
    ],
  ])('VITR-56 refuses a photo %s, saving nothing', async (_case, upload) => {
    const photoIds = [await catalog.uploadPhoto(), await upload()];
    const before = await catalog.snapshot();

    const answer = await catalog.create({ photoIds });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(INVALID_PHOTO);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-22 refuses a photo of another product, which stays as it was', async () => {
    const { photos } = await catalog.createProduct();
    const before = await catalog.snapshot();

    const answer = await catalog.create({ photoIds: [photos[0]!.id] });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(INVALID_PHOTO);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-22 gives a new photo to one product only, when two ask for it at once', async () => {
    for (let round = 1; round <= 20; round += 1) {
      const photoId = await catalog.uploadPhoto();

      const answers = await Promise.all([
        catalog.create({ photoIds: [photoId] }),
        catalog.create({ photoIds: [photoId] }),
      ]);

      const [created, refused] = answers.sort((a, b) => a.status - b.status);
      expect([created!.status, refused!.status], `round ${round}`).toEqual([201, 422]);
      expect(refused!.body).toEqual(INVALID_PHOTO);
      const saved = await rows();
      expect(saved).toHaveLength(round);
      expect(saved.filter(({ photos }) => (photos as string[]).includes(photoId))).toHaveLength(1);
    }
  });

  it('PROD-25 answers 503 and saves nothing while the storage does not answer', async () => {
    const photoIds = [await catalog.uploadPhoto()];
    const before = await catalog.snapshot();

    await catalog.storage.freeze();
    const answer = await catalog.create({ photoIds }).finally(() => catalog.storage.unfreeze());

    expect(answer.status).toBe(503);
    expect(answer.body).toEqual({
      code: 'PHOTO_STORAGE_UNAVAILABLE',
      message: 'Service unavailable',
    });
    expect(await catalog.snapshot()).toEqual(before);
    const record = await catalog.api.app.waitForLog(
      ({ msg }) => msg === 'photo storage unavailable',
    );
    expect(record.err).toMatchObject({ type: expect.any(String), stack: expect.any(String) });
    expect(record.err).not.toHaveProperty('message');
    expect(catalog.api.app.rawLogs()).not.toContain('X-Amz-');
  });

  it('PROD-03 refuses invalid data with every field, saving nothing', async () => {
    const before = await catalog.snapshot();

    const answer = await catalog.create({ name: ' ', priceCents: 0 });

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({
      fields: [
        { path: 'name', code: 'REQUIRED' },
        { path: 'priceCents', code: 'INVALID_PRICE' },
      ],
    });
    expect(await catalog.snapshot()).toEqual(before);
  });
});
