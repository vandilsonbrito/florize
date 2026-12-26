import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, JPG, photoFiles, PNG, sha256, type Authorization } from './catalog-api.js';

/** 10 MB, the largest photo that the product accepts. */
const LARGEST = 10_485_760;
const PHOTO = photoFiles(JPG);
/** 1 MB, the largest small copy. */
const LARGEST_SMALL = 1_048_576;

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

  it('VITR-56 authorizes a JPG copy beside the photo, even when the photo is a PNG', async () => {
    const body = { ...photoFiles(PNG), contentType: 'image/png' };

    const answer = await catalog.authorizePhoto(body);

    const { id, small } = answer.body as Authorization;
    expect(new URL(small.url).pathname).toBe(
      `/${catalog.storage.env.S3_BUCKET}/${catalog.stores.a}/${id}-small`,
    );
    expect(small.headers).toEqual({
      'Content-Type': 'image/jpeg',
      'x-amz-checksum-sha256': sha256(JPG),
    });
    const sent = await fetch(small.url, {
      method: 'PUT',
      headers: small.headers,
      body: new Uint8Array(JPG),
    });
    expect(sent.status).toBe(200);
  });

  it('VITR-56 takes at the address of the copy only the file that was authorized', async () => {
    const { small } = (await catalog.authorizePhoto(PHOTO)).body as Authorization;

    const sent = await fetch(small.url, {
      method: 'PUT',
      headers: small.headers,
      body: new Uint8Array(Buffer.concat([JPG, JPG])),
    });

    expect(sent.ok).toBe(false);
  });

  it('VITR-56 authorizes a small copy of 1 MB', async () => {
    const small = { ...PHOTO.small, size: LARGEST_SMALL };

    const answer = await catalog.authorizePhoto({ ...PHOTO, small });

    expect(answer.status).toBe(201);
  });

  it('VITR-56 refuses a small copy of one byte more than 1 MB', async () => {
    const small = { ...PHOTO.small, size: LARGEST_SMALL + 1 };

    const answer = await catalog.authorizePhoto({ ...PHOTO, small });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(invalid(['small.size', 'PHOTO_TOO_LARGE']));
  });

  it.each([
    ['small', undefined, 'small'],
    ['size', { ...PHOTO.small, size: 0 }, 'small.size'],
    ['sha256', { ...PHOTO.small, sha256: 'not a digest' }, 'small.sha256'],
  ])('VITR-56 authorizes nothing with a wrong %s of the copy', async (_name, small, path) => {
    const answer = await catalog.authorizePhoto({ ...PHOTO, small });

    expect(answer.status).toBe(422);
    expect(answer.body).toEqual(invalid([path, 'INVALID_PHOTO']));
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
    const answer = await catalog.authorizePhoto(photoFiles(JPG, PNG));

    await catalog.api.app.waitForLog(({ msg }) => msg === 'request completed');
    const logs = catalog.api.app.rawLogs();
    expect(answer.status).toBe(201);
    expect(logs).not.toContain('X-Amz-');
    expect(logs).not.toContain(PHOTO.sha256);
    expect(logs).not.toContain(sha256(PNG));
  });
});
