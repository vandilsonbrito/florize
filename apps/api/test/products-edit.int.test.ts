import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApi, DATA, JPG, type Product } from './catalog-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

describe('reading and editing a product', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  const photoIds = (product: Product) => product.photos.map(({ id }) => id);
  const readProduct = async (id: string) => (await catalog.read(id)).body as Product;

  it('PROD-01 answers owner with the data of the product', async () => {
    const created = await catalog.createProduct({}, 2);

    const answer = await catalog.read(created.id);

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      ...created,
      photos: created.photos.map(({ id }) => ({ id, url: expect.any(String) })),
    });
  });

  it('PROD-44 answers the same 404 for an archived, a missing and a malformed id', async () => {
    const { id } = await catalog.createProduct();
    await catalog.archive(id);

    for (const asked of [id, randomUUID(), 'abc']) {
      const answer = await catalog.read(asked);

      expect([answer.status, answer.body], asked).toEqual([404, NOT_FOUND]);
    }
  });

  it('PROD-04 PROD-13 saves the new data, and changes no other row', async () => {
    const other = await catalog.createProduct({ name: 'Girassóis' });
    const product = await catalog.createProduct();
    const before = await catalog.snapshot();

    const answer = await catalog.update(product.id, {
      name: 'Zínias do campo',
      description: '',
      priceCents: 100,
      photoIds: photoIds(product),
    });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      name: 'Zínias do campo',
      description: null,
      priceCents: 100,
      isAvailable: true,
    });
    const after = await catalog.snapshot();
    const { products: rowsBefore, ...restBefore } = before;
    const { products: rowsAfter, ...restAfter } = after;
    // Nothing else in the database moves, so no order could.
    expect(restAfter).toEqual(restBefore);
    const changed = rowsAfter!.filter((row) => !rowsBefore!.includes(row));
    expect(changed).toHaveLength(1);
    expect(JSON.parse(changed[0]!)).toMatchObject({
      id: product.id,
      name: 'Zínias do campo',
      search_name: 'zinias do campo',
    });
    expect(await readProduct(other.id)).toMatchObject({ name: 'Girassóis' });
  });

  it('PROD-04 does not create the product that is not there', async () => {
    const before = await catalog.snapshot();

    for (const id of [randomUUID(), 'abc']) {
      const answer = await catalog.update(id);

      expect([answer.status, answer.body]).toEqual([404, NOT_FOUND]);
    }
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-72 keeps the data and the photos of the last save', async () => {
    const product = await catalog.createProduct({}, 2);
    const last = await catalog.uploadPhoto();

    await catalog.update(product.id, { name: 'Primeiro', photoIds: photoIds(product) });
    await catalog.update(product.id, { name: 'Segundo', photoIds: [last] });

    const saved = await readProduct(product.id);
    expect([saved.name, photoIds(saved)]).toEqual(['Segundo', [last]]);
  });

  it('PROD-72 never mixes two saves made at the same time', async () => {
    const product = await catalog.createProduct({}, 1);
    const first = [await catalog.uploadPhoto(), await catalog.uploadPhoto()];
    const second = [await catalog.uploadPhoto()];
    const saves = [
      { name: 'Primeiro', priceCents: 100, photoIds: first },
      { name: 'Segundo', priceCents: 200, photoIds: second },
    ];

    for (let round = 0; round < 20; round += 1) {
      const answers = await Promise.all(saves.map((save) => catalog.update(product.id, save)));

      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      const { name, priceCents, photos } = await readProduct(product.id);
      expect(saves).toContainEqual({ name, priceCents, photoIds: photos.map(({ id }) => id) });
    }
  });

  it.each([true, false])(
    'PROD-39 keeps the availability of the database, %s, when the save does not say it',
    async (isAvailable) => {
      const product = await catalog.createProduct({ isAvailable: !isAvailable });
      await catalog.asSuperuser((client) =>
        client.query('UPDATE products SET is_available = $1', [isAvailable]),
      );

      const answer = await catalog.update(product.id, { photoIds: photoIds(product) });

      expect(answer.body).toMatchObject({ isAvailable });
    },
  );

  it('PROD-06 applies the switch of the form with the save', async () => {
    const product = await catalog.createProduct();

    const off = await catalog.update(product.id, {
      isAvailable: false,
      photoIds: photoIds(product),
    });
    const on = await catalog.update(product.id, {
      isAvailable: true,
      photoIds: photoIds(product),
    });

    expect([off.body, on.body]).toMatchObject([{ isAvailable: false }, { isAvailable: true }]);
  });

  it('PROD-74 takes a product off sale when its last photo is removed', async () => {
    const product = await catalog.createProduct();

    const answer = await catalog.update(product.id, { isAvailable: true, photoIds: [] });

    expect(answer.body).toMatchObject({ isAvailable: false, photos: [] });
  });

  it('PROD-75 keeps off a product that gets a photo without the switch', async () => {
    const product = await catalog.createProduct({}, 0);

    const answer = await catalog.update(product.id, { photoIds: [await catalog.uploadPhoto()] });

    expect(answer.body).toMatchObject({ isAvailable: false });
    expect((answer.body as Product).photos).toHaveLength(1);
  });

  it('PROD-84 takes a removed photo out of the answer, and keeps its file', async () => {
    const product = await catalog.createProduct({}, 2);
    const [removed, kept] = product.photos;

    const answer = await catalog.update(product.id, { photoIds: [kept!.id] });

    expect(photoIds(answer.body as Product)).toEqual([kept!.id]);
    expect((await fetch(removed!.url)).status).toBe(200);
  });

  it('PROD-25 saves a new price while the storage does not answer', async () => {
    const product = await catalog.createProduct();

    await catalog.storage.freeze();
    const answer = await catalog
      .update(product.id, { priceCents: 100, photoIds: photoIds(product) })
      .finally(() => catalog.storage.unfreeze());

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ priceCents: 100 });
  });

  it('PROD-22 refuses the photo of another product, and both stay as they were', async () => {
    const other = await catalog.createProduct();
    const product = await catalog.createProduct();
    const before = await catalog.snapshot();

    const answer = await catalog.update(product.id, { photoIds: photoIds(other) });

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: [{ path: 'photoIds', code: 'INVALID_PHOTO' }] });
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-51 refuses to edit an archived product, changing nothing', async () => {
    const product = await catalog.createProduct();
    await catalog.archive(product.id);
    const before = await catalog.snapshot();

    const answer = await catalog.update(product.id, { photoIds: [] });

    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ code: 'PRODUCT_ARCHIVED' });
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('PROD-09 refuses invalid data, changing nothing', async () => {
    const product = await catalog.createProduct();
    const before = await catalog.snapshot();

    const answer = await catalog.update(product.id, { ...DATA, name: '' });

    expect(answer.status).toBe(422);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it.each([
    ['a text sent as a photo', () => catalog.uploadPhoto(Buffer.from('not an image at all'))],
    ['a photo that was not sent', async () => randomUUID()],
    ['a photo of another store', () => catalog.uploadPhoto(JPG, catalog.ownerOfB)],
  ])('PROD-22 refuses %s on a saved product, changing nothing', async (_case, upload) => {
    const product = await catalog.createProduct();
    const added = await upload();
    const before = await catalog.snapshot();

    const answer = await catalog.update(product.id, {
      name: 'Zínias',
      photoIds: [...photoIds(product), added],
    });

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: [{ path: 'photoIds', code: 'INVALID_PHOTO' }] });
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('VITR-56 saves the price of a product whose photo has no copy, with the storage off', async () => {
    const product = await catalog.createProduct();
    // As the photos sent before there was a small copy.
    await catalog.deleteFile(`${catalog.stores.a}/${product.photos[0]!.id}-small`);
    await catalog.storage.freeze();

    const answer = await catalog
      .update(product.id, { priceCents: 100, photoIds: photoIds(product) })
      .finally(() => catalog.storage.unfreeze());

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ priceCents: 100 });
  });

  const WAITING = `SELECT 1 FROM pg_stat_activity
    WHERE usename = 'florize_app' AND wait_event_type = 'Lock'`;

  /** Holds the row, starts the save, changes the row and only then lets the save go on. */
  const saveWhileHeld = (id: string, change: string, body: object) =>
    catalog.asSuperuser(async (holder) => {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM products WHERE id = $1 FOR UPDATE', [id]);
      const answer = catalog.update(id, body);
      // By then the save has read the product once, and waits for the row.
      const expectWaiting = async () => {
        const waiting = await catalog.asSuperuser((other) => other.query(WAITING));
        expect(waiting.rowCount).toBe(1);
      };
      // The machine of the CI is slow.
      await vi.waitFor(expectWaiting, { timeout: 10_000 });
      await holder.query(`UPDATE products SET ${change} WHERE id = $1`, [id]);
      await holder.query('COMMIT');
      return answer;
    });

  it('PROD-51 refuses a save that was on the way when the product was archived', async () => {
    const product = await catalog.createProduct();
    const before = await catalog.snapshot();

    const answer = await saveWhileHeld(product.id, 'archived_at = now(), is_available = false', {
      name: 'Zínias',
      photoIds: photoIds(product),
    });

    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ code: 'PRODUCT_ARCHIVED' });
    const after = await catalog.snapshot();
    expect(JSON.parse(after.products![0]!)).toEqual({
      ...(JSON.parse(before.products![0]!) as object),
      is_available: false,
      archived_at: expect.any(String),
    });
    expect({ ...after, products: [] }).toEqual({ ...before, products: [] });
  });

  it('PROD-39 keeps off a product turned off while a save without the switch was on the way', async () => {
    const product = await catalog.createProduct();

    const answer = await saveWhileHeld(product.id, 'is_available = false', {
      name: 'Zínias',
      photoIds: photoIds(product),
    });

    expect(answer.status).toBe(200);
    expect(await readProduct(product.id)).toMatchObject({ name: 'Zínias', isAvailable: false });
  });

  it('PROD-25 keeps no transaction open while the storage does not answer', async () => {
    const product = await catalog.createProduct();
    const added = await catalog.uploadPhoto();
    // Those of a save that does not wait for the storage last milliseconds.
    const open = `SELECT 1 FROM pg_stat_activity
      WHERE usename = 'florize_app' AND xact_start < now() - interval '1 second'`;
    const samples: number[] = [];
    let isAnswered = false;

    await catalog.storage.freeze();
    const answer = catalog
      .update(product.id, { photoIds: [added] })
      .finally(() => (isAnswered = true));
    await catalog
      .asSuperuser(async (client) => {
        while (!isAnswered) {
          samples.push((await client.query(open)).rowCount!);
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      })
      .finally(() => catalog.storage.unfreeze());

    expect((await answer).status).toBe(503);
    // Long enough to have seen one.
    expect(samples.length).toBeGreaterThan(20);
    expect(samples.filter(Boolean)).toEqual([]);
  });
});
