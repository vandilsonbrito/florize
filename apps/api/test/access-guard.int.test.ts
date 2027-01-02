import { Controller, Get, type INestApplication } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Access, Current, type CurrentAccess } from '../src/shared/http/access.js';
import { createItem, ItemsController } from './item-routes.js';
import { StoreApi, type Person } from './store-api.js';
import { createTestTables, createTwoStores, type TwoStores } from './tenant-tables.js';

const DAY = 24 * 60 * 60 * 1_000;
const NOBODY = '0197a1b2-0000-7000-8000-000000000000';
const UNAUTHENTICATED = { code: 'UNAUTHENTICATED', message: 'Not authenticated' };
const FORBIDDEN = { code: 'FORBIDDEN', message: 'Not allowed' };
const NO_ACTIVE_STORE = { code: 'NO_ACTIVE_STORE', message: 'Not allowed' };

@Access('public')
@Controller('current')
class CurrentController {
  @Get('public')
  public(@Current() access: CurrentAccess) {
    return access;
  }

  @Access('session')
  @Get('session')
  session(@Current() access: CurrentAccess) {
    return access;
  }

  @Access('staff')
  @Get('staff')
  staff(@Current() access: CurrentAccess) {
    return access;
  }
}

describe('access to the routes', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;
  let itemOfA: string;

  beforeAll(async () => {
    api = await StoreApi.start([ItemsController, CurrentController]);
    await createTestTables(api.database);
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    staff = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    itemOfA = await api.service.withTenant(stores.a, (tx) => createItem(tx, 'rosas de A'));
    await api.service.withTenant(stores.b, (tx) => createItem(tx, 'rosas de B'));
    api.app.clearLogs();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const itemsOfA = () => [{ id: itemOfA, name: 'rosas de A' }];
  const readItems = async ({ cookie }: Person) => api.send('GET', '/items', { cookie });

  it('AUTH-34 takes the store from the active membership of who has the session', async () => {
    const ana = await api.signUp('Ana Souza', { tenantId: stores.b, role: 'owner' });

    expect((await readItems(owner)).body).toEqual(itemsOfA());
    expect((await readItems(staff)).body).toEqual(itemsOfA());
    expect((await readItems(ana)).body).toMatchObject([{ name: 'rosas de B' }]);
    expect((await api.send('GET', '/current/staff', staff)).body).toEqual({
      user: { id: staff.userId, name: 'Tiago Reis' },
      store: { tenantId: stores.a, role: 'staff' },
    });
  });

  it.each([
    ['no cookie', undefined],
    ['an empty cookie', '__Host-florize_session='],
    ['an unknown token', '__Host-florize_session=unknown'],
  ])('AUTH-34 answers 401 on a route without a mark when there is %s', async (_case, cookie) => {
    expect(await api.send('GET', '/items', { cookie })).toMatchObject({
      status: 401,
      body: UNAUTHENTICATED,
    });
  });

  it('AUTH-35 ignores the store named in the body, in the query and in a header', async () => {
    const other = stores.b;
    const answer = await api.send(
      'PATCH',
      `/items/${itemOfA}?tenantId=${other}&tenant_id=${other}`,
      {
        cookie: owner.cookie,
        body: { name: 'tulipas', tenantId: other, tenant_id: other, store: { tenantId: other } },
        headers: { 'X-Tenant-Id': other, 'Tenant-Id': other },
      },
    );

    expect(answer).toMatchObject({ status: 200, body: { id: itemOfA, name: 'tulipas' } });
    expect((await readItems(owner)).body).toEqual([{ id: itemOfA, name: 'tulipas' }]);
  });

  it('AUTH-25 answers 401 at 7 days without use', async () => {
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'], now: start + 7 * DAY + 1_000 });
    expect(await readItems(owner)).toMatchObject({ status: 401, body: UNAUTHENTICATED });

    vi.setSystemTime(start + 7 * DAY - 60_000);
    expect((await readItems(owner)).status).toBe(200);
  });

  it('AUTH-26 answers 401 at 30 days, even to a session in use', async () => {
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    for (const day of [6, 12, 18, 24, 29]) {
      vi.setSystemTime(start + day * DAY);
      expect((await readItems(owner)).status, `day ${day}`).toBe(200);
    }

    vi.setSystemTime(start + 30 * DAY + 1_000);
    expect(await readItems(owner)).toMatchObject({ status: 401, body: UNAUTHENTICATED });
  });

  it('AUTH-29 answers 401 to the token of a session that was signed out', async () => {
    expect((await readItems(owner)).status).toBe(200);

    expect((await api.send('DELETE', '/session', owner)).status).toBe(204);

    expect(await readItems(owner)).toMatchObject({ status: 401, body: UNAUTHENTICATED });
    expect((await readItems(staff)).status).toBe(200);
  });

  it('AUTH-43 applies a new role from the next request on, in the same session', async () => {
    const rename = () =>
      api.send('PATCH', `/items/${itemOfA}`, { ...staff, body: { name: 'tulipas' } });
    expect((await rename()).status).toBe(403);

    await api.changeMembership(owner, `role = 'staff'`);
    await api.changeMembership(staff, `role = 'owner'`);
    expect((await rename()).status).toBe(200);

    await api.changeMembership(staff, `role = 'staff'`);
    expect((await rename()).status).toBe(403);
  });

  it('AUTH-44 answers 403 after the membership is revoked, and changes nothing', async () => {
    await api.changeMembership(owner, 'revoked_at = now()');

    const read = await readItems(owner);
    const write = await api.send('PATCH', `/items/${itemOfA}`, {
      ...owner,
      body: { name: 'tulipas' },
    });

    expect(read).toMatchObject({ status: 403, body: NO_ACTIVE_STORE });
    expect(write).toMatchObject({ status: 403, body: NO_ACTIVE_STORE });
    expect((await readItems(staff)).body).toEqual(itemsOfA());
  });

  it('AUTH-49 refuses the staff in the same way whether or not the resource exists', async () => {
    const ids = [itemOfA, NOBODY, 'malformed'];
    const answers = [];
    for (const id of ids) {
      answers.push(
        await api.send('PATCH', `/items/${id}`, { ...staff, body: { name: 'tulipas' } }),
      );
    }

    for (const answer of answers) {
      expect(answer).toMatchObject({ status: 403, body: FORBIDDEN });
      expect(answer.text).toBe(answers[0]?.text);
    }
    expect((await readItems(staff)).body).toEqual(itemsOfA());
  });

  it('AUTH-49 records who was refused, only with the ids', async () => {
    await api.send('PATCH', `/items/${itemOfA}`, { ...staff, body: { name: 'tulipas' } });

    const record = await api.app.waitForLog(
      ({ msg }) => msg === 'access refused: insufficient role',
    );

    expect(record).toEqual({
      level: 'warn',
      time: expect.any(String),
      name: 'api',
      context: 'AccessGuard',
      correlationId: expect.any(String),
      tenantId: stores.a,
      userId: staff.userId,
      msg: 'access refused: insufficient role',
    });
  });

  it('AUTH-63 lets an account without a store into the routes that ask only for a session', async () => {
    const bia = await api.signUp('Bia Ramos');

    expect(await api.send('GET', '/current/session', bia)).toMatchObject({
      status: 200,
      body: { user: { id: bia.userId, name: 'Bia Ramos' } },
    });
    expect(await readItems(bia)).toMatchObject({ status: 403, body: NO_ACTIVE_STORE });
    expect((await api.send('GET', '/current/session')).status).toBe(401);
  });

  it('AUTH-27 does not look at the session on a public route', async () => {
    const readLastUse = () =>
      api.database.query('florize_app', 'SELECT last_used_at FROM sessions');
    const before = await readLastUse();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 2 * 60 * 60 * 1_000 });

    expect((await api.send('GET', '/current/public', owner)).body).toEqual({});
    expect(await readLastUse()).toEqual(before);
  });
});

describe('public routes of the api', () => {
  let api: StoreApi;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  afterAll(async () => {
    await api?.stop();
  });

  /** Every address that Express knows, as in `GET /health`. */
  function listRoutes(app: INestApplication): [method: string, path: string][] {
    const { router } = app.getHttpAdapter().getInstance() as {
      router: { stack: { route?: { path: string; methods: Record<string, boolean> } }[] };
    };
    return router.stack.flatMap(({ route }) =>
      Object.keys(route?.methods ?? {}).map((method): [string, string] => [
        method.toUpperCase(),
        route!.path.replace('/api/v1', ''),
      ]),
    );
  }

  // A new public route has to be added here on purpose.
  it('AUTH-34 asks for a session on every route, except for these', async () => {
    const open = [];
    for (const [method, path] of listRoutes(api.app.app)) {
      const { status } = await api.send(method, path);
      if (status !== 401) open.push(`${method} ${path}`);
    }

    expect(open.sort()).toEqual([
      'DELETE /session',
      'GET /health',
      'GET /invitation-links/:token',
      'GET /order-links/:token',
      'GET /order-links/:token/payment',
      'GET /password-reset-links/:token',
      // Open to the customers, and answers 404 unless the store is published.
      'GET /stores/:slug',
      'GET /stores/:slug/address',
      'GET /stores/:slug/availability',
      'GET /stores/:slug/delivery',
      'GET /stores/:slug/products',
      'GET /stores/:slug/products/:id',
      'POST /invitation-links/:token/acceptance',
      'POST /invitation-links/:token/account',
      // Open to who has the link, and answers 404 unless the payment is simulated.
      'POST /order-links/:token/simulated-payment',
      'POST /password-reset-links/:token',
      'POST /password-resets',
      'POST /session',
      'POST /signup',
      // Open to the customers, who buy without an account.
      'POST /stores/:slug/orders',
    ]);
  });
});
