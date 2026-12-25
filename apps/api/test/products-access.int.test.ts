import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogApi, DATA, JPG, sha256, type Product } from './catalog-api.js';
import type { Person } from './store-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const PHOTO = { contentType: 'image/jpeg', size: JPG.length, sha256: sha256(JPG) };

interface Route {
  name: string;
  method: string;
  path: (id: string) => string;
  body?: (id: string) => object;
  /** Whether staff may call it. */
  forStaff?: boolean;
  /** Whether it asks for one product. */
  ofOne?: boolean;
}

const ROUTES: Route[] = [
  { name: 'list', method: 'GET', path: () => '/products', forStaff: true },
  { name: 'read', method: 'GET', path: (id) => `/products/${id}`, ofOne: true },
  { name: 'create', method: 'POST', path: () => '/products', body: (id) => ({ ...DATA, id }) },
  {
    name: 'edit',
    method: 'PUT',
    path: (id) => `/products/${id}`,
    body: () => DATA,
    ofOne: true,
  },
  {
    name: 'availability',
    method: 'PUT',
    path: (id) => `/products/${id}/availability`,
    body: () => ({ isAvailable: false }),
    forStaff: true,
    ofOne: true,
  },
  { name: 'archive', method: 'PUT', path: (id) => `/products/${id}/archive`, ofOne: true },
  { name: 'photo', method: 'POST', path: () => '/product-photos', body: () => PHOTO },
];

describe('who reaches the products', () => {
  let catalog: CatalogApi;
  let product: Product;
  let ofB: Product;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
  });

  beforeEach(async () => {
    await catalog.reset();
    product = await catalog.createProduct();
    ofB = await catalog.createProduct({ name: 'Girassóis de B' }, 1, catalog.ownerOfB);
    catalog.api.app.clearLogs();
  });

  afterAll(async () => {
    await catalog?.stop();
  });

  const call = ({ method, path, body }: Route, id: string, person?: Person) =>
    catalog.api.send(method, path(id), { cookie: person?.cookie, body: body?.(id) });

  it.each(ROUTES)('PROD-43 answers 401 without a session: $name', async (route) => {
    const before = await catalog.snapshot();

    const answer = await call(route, product.id);

    expect(answer.status).toBe(401);
    expect(await catalog.snapshot()).toEqual(before);
  });

  it.each(ROUTES)(
    'PROD-80 answers 403 to who was removed, before looking for the product: $name',
    async (route) => {
      await catalog.api.changeMembership(catalog.owner, 'revoked_at = now()');
      const before = await catalog.snapshot();

      for (const id of [product.id, ofB.id, randomUUID()]) {
        const answer = await call(route, id, catalog.owner);

        expect([answer.status, answer.body]).toMatchObject([403, { code: 'NO_ACTIVE_STORE' }]);
      }
      expect(await catalog.snapshot()).toEqual(before);
    },
  );

  it.each(ROUTES.filter((route) => !route.forStaff))(
    'PROD-42 answers 403 to staff, whatever the product: $name',
    async (route) => {
      const before = await catalog.snapshot();

      for (const id of [product.id, ofB.id, randomUUID()]) {
        const answer = await call(route, id, catalog.staff);

        expect([answer.status, answer.body]).toMatchObject([403, { code: 'FORBIDDEN' }]);
      }
      expect(await catalog.snapshot()).toEqual(before);
    },
  );

  it.each(ROUTES.filter((route) => route.ofOne))(
    'PROD-44 answers a product of another store as a missing one: $name',
    async (route) => {
      const people = route.forStaff ? [catalog.owner, catalog.staff] : [catalog.owner];
      const before = await catalog.snapshot();

      for (const person of people) {
        const other = await call(route, ofB.id, person);
        const missing = await call(route, randomUUID(), person);

        expect([other.status, other.body]).toEqual([404, NOT_FOUND]);
        expect([missing.status, missing.text]).toEqual([other.status, other.text]);
      }
      expect(await catalog.snapshot()).toEqual(before);
    },
  );

  it('PROD-44 creates a product of its own with the id of another store, which stays', async () => {
    const read = () => catalog.read(ofB.id, catalog.ownerOfB);
    const before = (await read()).body as Product;

    const answer = await catalog.create({ id: ofB.id, name: 'De A' });

    expect(answer.status).toBe(201);
    expect((await read()).body).toMatchObject({ name: before.name, photos: [before.photos[0]] });
  });

  it('PROD-45 changes only the store of the session, whatever the body says', async () => {
    const before = await catalog.read(ofB.id, catalog.ownerOfB);

    const answer = await catalog.update(product.id, {
      tenantId: catalog.stores.b,
      name: 'De A',
    });

    expect(answer.body).toMatchObject({ id: product.id, name: 'De A' });
    expect((await catalog.read(ofB.id, catalog.ownerOfB)).body).toMatchObject({
      name: (before.body as Product).name,
    });
  });

  it('PROD-65 records each change with the correlation id, and nothing of the product', async () => {
    const id = randomUUID();
    const photoIds = [await catalog.uploadPhoto()];
    const data = { ...DATA, name: 'Nome que não vai ao log', photoIds };
    const changes: [string, string, string, object?][] = [
      ['product created', 'POST', '/products', { ...data, id }],
      ['product updated', 'PUT', `/products/${id}`, data],
      [
        'product availability changed',
        'PUT',
        `/products/${id}/availability`,
        { isAvailable: false },
      ],
      ['product archived', 'PUT', `/products/${id}/archive`],
    ];

    for (const [index, [message, method, path, body]] of changes.entries()) {
      const correlationId = `change-${index}`;
      const headers = { 'X-Correlation-Id': correlationId };
      await catalog.api.send(method, path, { cookie: catalog.owner.cookie, body, headers });

      const record = await catalog.api.app.waitForLog(({ msg }) => msg === message);
      expect(record, message).toMatchObject({
        correlationId,
        tenantId: catalog.stores.a,
        userId: catalog.owner.userId,
        productId: id,
      });
    }

    const logs = catalog.api.app.rawLogs();
    for (const secret of [data.name, data.description, 'X-Amz-', sha256(JPG)]) {
      expect(logs).not.toContain(secret);
    }
  });

  it('PROD-65 records the refusal of a photo of a product with its id', async () => {
    const photoId = randomUUID();

    await catalog.create({ photoIds: [photoId] });

    const record = await catalog.api.app.waitForLog(({ msg }) => msg === 'photo refused');
    expect(record).toMatchObject({
      correlationId: expect.any(String),
      tenantId: catalog.stores.a,
      userId: catalog.owner.userId,
      photoId,
    });
  });
});
