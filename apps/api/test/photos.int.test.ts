import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, JPG, sha256, type Authorization } from './catalog-api.js';

/** 10 MB, the largest photo that the product accepts. */
const LARGEST = 10_485_760;
const PHOTO = { contentType: 'image/jpeg', size: JPG.length, sha256: sha256(JPG) };

const invalid = (...fields: [string, string][]) => ({
  code: 'VALIDATION_FAILED',
  message: 'Invalid fields',
  fields: fields.map(([path, code]) => ({ path, code })),
});

describe('authorization to upload a photo', () => {
  let catalog: CatalogApi;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(() => catalog.reset());

  afterAll(async () => {
    await catalog?.stop();
  });

  it('PROD-27 lets owner send one file, to the path of the store of the session', async () => {
    const answer = await catalog.authorizePhoto({ ...PHOTO, tenantId: catalog.stores.b });

    const { id, url, headers } = answer.body as Authorization;
    expect(answer.status).toBe(201);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new URL(url).pathname).toBe(
      `/${catalog.storage.env.S3_BUCKET}/${catalog.stores.a}/${id}`,
    );
    expect(headers).toEqual({
      'Content-Type': 'image/jpeg',
      'x-amz-checksum-sha256': PHOTO.sha256,
    });
    const sent = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(JPG) });
    expect(sent.status).toBe(200);
  });

  it('PROD-27 gives no authorization without a session, to staff or to who was removed', async () => {
    const anonymous = await catalog.authorizePhoto(PHOTO, null);
    const byStaff = await catalog.authorizePhoto(PHOTO, catalog.staff);
    await catalog.api.changeMembership(catalog.owner, 'revoked_at = now()');
    const revoked = await catalog.authorizePhoto(PHOTO);

    expect([anonymous.status, byStaff.status, revoked.status]).toEqual([401, 403, 403]);
    for (const { text } of [anonymous, byStaff, revoked]) expect(text).not.toContain('url');
  });

  it.each(['image/jpeg', 'image/png'])('PROD-19 authorizes %s of 10 MB', async (contentType) => {
    const answer = await catalog.authorizePhoto({ ...PHOTO, contentType, size: LARGEST });

    expect(answer.status).toBe(201);
  });

  it('PROD-20 refuses a file of one byte more than 10 MB', async () => {
    const answer = await catalog.authorizePhoto({ ...PHOTO, size: LARGEST + 1 });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(invalid(['size', 'PHOTO_TOO_LARGE']));
  });

  it.each(['image/heic', 'image/gif', 'text/html', 'IMAGE/JPEG', ''])(
    'PROD-21 refuses the type "%s"',
    async (contentType) => {
      const answer = await catalog.authorizePhoto({ ...PHOTO, contentType });

      expect(answer.status).toBe(422);
      expect(answer.body).toEqual(invalid(['contentType', 'INVALID_PHOTO_TYPE']));
    },
  );

  it('PROD-21 names every field that is refused at once', async () => {
    const answer = await catalog.authorizePhoto({
      ...PHOTO,
      contentType: 'image/heic',
      size: LARGEST + 1,
    });

    expect(answer.body).toEqual(
      invalid(['contentType', 'INVALID_PHOTO_TYPE'], ['size', 'PHOTO_TOO_LARGE']),
    );
  });

  it.each([
    ['size', 0],
    ['size', -1],
    ['size', 1.5],
    ['size', '10'],
    ['sha256', 'not a digest'],
    ['sha256', ''],
    ['sha256', undefined],
  ])('PROD-28 authorizes nothing when %s is %s', async (field, value) => {
    const answer = await catalog.authorizePhoto({ ...PHOTO, [field]: value });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(invalid([field, 'INVALID_PHOTO']));
  });

  it('PROD-65 records a refused photo with the correlation id and nothing of the file', async () => {
    await catalog.api.send('POST', '/product-photos', {
      cookie: catalog.owner.cookie,
      body: { ...PHOTO, contentType: 'image/heic' },
      headers: { 'X-Correlation-Id': 'refused-1' },
    });

    const record = await catalog.api.app.waitForLog(({ msg }) => msg === 'photo refused');
    expect(record).toMatchObject({
      correlationId: 'refused-1',
      tenantId: catalog.stores.a,
      userId: catalog.owner.userId,
    });
    expect(catalog.api.app.rawLogs()).not.toContain(PHOTO.sha256);
  });

  it('PROD-65 keeps the signed address and the SHA-256 out of the log', async () => {
    const answer = await catalog.authorizePhoto(PHOTO);

    await catalog.api.app.waitForLog(({ msg }) => msg === 'request completed');
    const logs = catalog.api.app.rawLogs();
    expect(answer.status).toBe(201);
    expect(logs).not.toContain('X-Amz-');
    expect(logs).not.toContain(PHOTO.sha256);
  });
});
