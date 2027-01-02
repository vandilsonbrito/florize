import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, JPG, photoFiles, type Authorization } from './catalog-api.js';
import { migrate, withMigrationsBefore } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import type { Person } from './store-api.js';

const SETTINGS = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  phone: '41900000210',
  pickupAddress: 'Rua das Camélias, 210',
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};
const COLORS = ['rose', 'wine', 'terracotta', 'mustard', 'leaf', 'blue', 'lavender', 'graphite'];

const refused = (path: string, code: string) => ({
  code: 'VALIDATION_FAILED',
  message: 'Invalid fields',
  fields: [{ path, code }],
});

interface Brand {
  logoPhotoId: string | null;
  logoUrl: string | null;
  brandColor: string;
}

describe('the logo and the colour of a store', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  const save = (changes: object = {}, person: Person = catalog.owner) =>
    catalog.api.send('PUT', '/store/settings', {
      cookie: person.cookie,
      body: { ...SETTINGS, ...changes },
    });

  const read = () => catalog.api.send('GET', '/store/settings', { cookie: catalog.owner.cookie });

  /** Saves the logo given, and returns its id. */
  async function saveLogo(): Promise<string> {
    const logoPhotoId = await catalog.uploadPhoto();
    const answer = await save({ logoPhotoId });
    expect(answer.status, answer.text).toBe(200);
    return logoPhotoId;
  }

  /** The address is of the small copy of the photo, in the folder of the store. */
  const smallCopy = (photoId: string, tenantId = catalog.stores.a) =>
    `/${catalog.storage.env.S3_BUCKET}/${tenantId}/${photoId}-small`;

  it('MARC-05 saves the logo and the colour with the other fields', async () => {
    const logoPhotoId = await catalog.uploadPhoto();

    const answer = await save({ logoPhotoId, brandColor: 'leaf' });

    const { logoUrl, ...settings } = answer.body as Brand;
    expect(answer.status).toBe(200);
    expect(settings).toEqual({ ...SETTINGS, isPublished: false, logoPhotoId, brandColor: 'leaf' });
    expect(new URL(logoUrl!).pathname).toBe(smallCopy(logoPhotoId));
    expect((await fetch(logoUrl!)).status).toBe(200);
    expect((await read()).body).toEqual(answer.body);
  });

  it.each(COLORS)('MARC-05 accepts the colour %s', async (brandColor) => {
    const answer = await save({ brandColor });

    expect(answer.status).toBe(200);
    expect((answer.body as Brand).brandColor).toBe(brandColor);
  });

  it('MARC-05 keeps the logo and the colour when the fields are not sent', async () => {
    const logoPhotoId = await saveLogo();
    await save({ brandColor: 'blue' });

    const answer = await save({ name: 'Casa Jacinta Flores' });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ logoPhotoId, brandColor: 'blue' });
  });

  it('MARC-06 leaves the store without a logo when it is sent as null', async () => {
    await saveLogo();

    const answer = await save({ logoPhotoId: null });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ logoPhotoId: null, logoUrl: null });
    expect((await read()).body).toMatchObject({ logoPhotoId: null, logoUrl: null });
  });

  it.each(['pink', 'LEAF', '#1F6B4A', '', null])(
    'MARC-12 refuses the colour %s and saves no field',
    async (brandColor) => {
      const before = await catalog.snapshot();

      const answer = await save({ brandColor, name: 'Outro nome' });

      expect(answer.status).toBe(422);
      expect(answer.body).toEqual(refused('brandColor', 'INVALID_COLOR'));
      expect(await catalog.snapshot()).toEqual(before);
    },
  );

  it('MARC-13 refuses the logo that another store sent, and keeps the one before', async () => {
    await saveLogo();
    const ofB = await catalog.uploadPhoto(JPG, catalog.ownerOfB);
    const before = await catalog.snapshot();

    const answer = await save({ logoPhotoId: ofB });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(refused('logoPhotoId', 'INVALID_PHOTO'));
    expect(await catalog.snapshot()).toEqual(before);
  });

  it.each([
    ['nobody sent', () => randomUUID()],
    ['is not an id', () => '../other'],
  ])('MARC-13 refuses a logo that %s', async (_name, logoPhotoId) => {
    const answer = await save({ logoPhotoId: logoPhotoId() });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(refused('logoPhotoId', 'INVALID_PHOTO'));
  });

  it('MARC-13 refuses a logo that was authorized and never arrived', async () => {
    const { id } = (await catalog.authorizePhoto(photoFiles(JPG))).body as Authorization;

    const answer = await save({ logoPhotoId: id });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(refused('logoPhotoId', 'INVALID_PHOTO'));
  });

  it('MARC-14 answers 403 to staff and changes nothing', async () => {
    const logoPhotoId = await catalog.uploadPhoto();
    const before = await catalog.snapshot();

    const saved = await save({ logoPhotoId, brandColor: 'leaf' }, catalog.staff);
    const upload = await catalog.authorizePhoto(photoFiles(JPG), catalog.staff);

    expect([saved.status, upload.status]).toEqual([403, 403]);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it('MARC-17 gives the colour rose, and no logo, to who chose nothing', async () => {
    const answer = await read();

    expect(answer.body).toMatchObject({ brandColor: 'rose', logoPhotoId: null, logoUrl: null });
  });

  it('MARC-05 saves without reaching the storage while the logo is the same', async () => {
    const logoPhotoId = await saveLogo();

    await catalog.storage.freeze();
    const answer = await save({ logoPhotoId, brandColor: 'wine' }).finally(() =>
      catalog.storage.unfreeze(),
    );

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ logoPhotoId, brandColor: 'wine' });
  });

  it('MARC-13 answers 503 and saves nothing while the storage does not answer', async () => {
    const logoPhotoId = await catalog.uploadPhoto();
    const before = await catalog.snapshot();

    await catalog.storage.freeze();
    const answer = await save({ logoPhotoId, name: 'Outro nome' }).finally(() =>
      catalog.storage.unfreeze(),
    );

    expect(answer.status).toBe(503);
    expect(answer.body).toMatchObject({ code: 'PHOTO_STORAGE_UNAVAILABLE' });
    expect(await catalog.snapshot()).toEqual(before);
  });
});

describe('the brand on the storefront', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(async () => {
    await catalog.reset();
    await catalog.api.database.query(
      'florize_migrator',
      `UPDATE tenants SET is_published = true, phone = '41900000210', pickup_address = 'Rua A, 1'`,
    );
  });

  afterAll(async () => {
    await catalog?.stop();
  });

  const visit = (slug: string) => catalog.api.send('GET', `/stores/${slug}`);

  /** Saves a logo and a colour as the owner of the store, and returns the id of the logo. */
  async function brand(owner: Person, slug: string, brandColor: string): Promise<string> {
    const logoPhotoId = await catalog.uploadPhoto(JPG, owner);
    const body = { ...SETTINGS, slug, logoPhotoId, brandColor };
    const answer = await catalog.api.send('PUT', '/store/settings', { cookie: owner.cookie, body });
    expect(answer.status, answer.text).toBe(200);
    return logoPhotoId;
  }

  it('MARC-38 gives each of two stores its own logo and colour', async () => {
    const ofA = await brand(catalog.owner, 'loja-a', 'leaf');
    const ofB = await brand(catalog.ownerOfB, 'loja-b', 'blue');

    for (const [slug, tenantId, photoId, brandColor] of [
      ['loja-a', catalog.stores.a, ofA, 'leaf'],
      ['loja-b', catalog.stores.b, ofB, 'blue'],
    ] as const) {
      const body = (await visit(slug)).body as Brand;

      expect(body.brandColor).toBe(brandColor);
      expect(new URL(body.logoUrl!).pathname).toBe(
        `/${catalog.storage.env.S3_BUCKET}/${tenantId}/${photoId}-small`,
      );
      expect(body).not.toHaveProperty('logoPhotoId');
    }
  });

  it('MARC-38 answers the same 404, with no brand, for a store that is not published', async () => {
    await brand(catalog.owner, 'loja-a', 'leaf');
    await catalog.api.database.query(
      'florize_migrator',
      `UPDATE tenants SET is_published = false WHERE id = $1`,
      [catalog.stores.a],
    );

    const answer = await visit('loja-a');

    expect(answer.status).toBe(404);
    expect(answer.body).toEqual({ code: 'NOT_FOUND', message: 'Not found' });
  });
});

describe('the columns of the brand', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await startPostgres();
    const before = await withMigrationsBefore('20270102000000_store_brand');
    try {
      await migrate(database.url('florize_migrator'), before.configPath);
    } finally {
      await before.remove();
    }
    await database.query(
      'florize_app',
      `INSERT INTO tenants (name, slug) VALUES ('Casa Jacinta', 'casa-jacinta')`,
    );
    await migrate(database.url('florize_migrator'));
  });

  afterAll(async () => {
    await database?.stop();
  });

  const update = (assignment: string) =>
    database.query('florize_app', `UPDATE tenants SET ${assignment} RETURNING id`);

  it('MARC-17 gives rose, and no logo, to a store that was already there', async () => {
    const rows = await database.query(
      'florize_app',
      'SELECT brand_color, logo_photo_id FROM tenants',
    );

    expect(rows).toEqual([{ brand_color: 'rose', logo_photo_id: null }]);
  });

  it('MARC-05 lets the application change the two columns', async () => {
    expect(await update(`brand_color = 'leaf'`)).toHaveLength(1);
    expect(await update('logo_photo_id = gen_random_uuid()')).toHaveLength(1);
  });

  it('MARC-12 the database refuses a colour outside the palette', async () => {
    await expect(update(`brand_color = 'pink'`)).rejects.toMatchObject({
      code: '23514',
      constraint: 'tenants_brand_color_ck',
    });
  });
});
