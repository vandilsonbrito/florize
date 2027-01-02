import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const PROFILE = { name: 'Casa Jacinta', phone: '41900000210' };
const SETTINGS = {
  ...PROFILE,
  slug: 'casa-jacinta',
  pickupAddress: 'Rua das Camélias, 210',
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};
const PICKUP_ADDRESS = SETTINGS.pickupAddress;

describe('the public profile of a store', () => {
  let PUBLIC: object;
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    await save();
    await setPublished(true);
    PUBLIC = {
      id: stores.a,
      ...PROFILE,
      isDeliveryOffered: false,
      isPaymentSimulated: true,
      logoUrl: null,
      brandColor: 'rose',
    };
  });

  afterAll(async () => {
    await api?.stop();
  });

  const save = (changes: object = {}) =>
    api.send('PUT', '/store/settings', {
      cookie: owner.cookie,
      body: { ...SETTINGS, ...changes },
    });

  const setPublished = (isPublished: boolean) =>
    api.send('PUT', '/store/publication', { cookie: owner.cookie, body: { isPublished } });

  const visit = (slug: string) => api.send('GET', `/stores/${slug}`);

  const addArea = (tenantId: string, isActive = true) =>
    api.database.queryAsSuperuser(
      `INSERT INTO delivery_zones (tenant_id, id, name, cep_start, cep_end, fee_cents, is_active)
       VALUES ($1, gen_random_uuid(), 'Batel', 80420000, 80440999, 1800, $2)`,
      [tenantId, isActive],
    );

  /** The answer as it arrives, without what differs in every request. */
  async function rawVisit(slug: string) {
    const response = await fetch(`${api.app.url}/api/v1/stores/${slug}`);
    const headers = [...response.headers].filter(
      ([name]) => !['date', 'x-correlation-id'].includes(name),
    );
    return { status: response.status, headers, body: await response.text() };
  }

  /** Every row of every table, to prove what a request changed. */
  async function readEveryTable() {
    const tables = await api.database.query<{ name: string }>(
      'florize_migrator',
      `SELECT tablename AS name FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`,
    );
    const rows: Record<string, Record<string, unknown>[]> = {};
    for (const { name } of tables) {
      const found = await api.database.query<{ row: Record<string, unknown> }>(
        'florize_migrator',
        `SELECT to_jsonb(t) AS row FROM ${name} t ORDER BY t::text`,
      );
      rows[name] = found.map(({ row }) => row);
    }
    return rows;
  }

  it('VITR-07 VITR-65 answers the id, the name, the phone and the pickup address, and nothing else', async () => {
    const answer = await visit('casa-jacinta');

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ ...PUBLIC, pickupAddress: PICKUP_ADDRESS });
  });

  it('AREA-73 shows the address while the pickup is on', async () => {
    const answer = await visit('casa-jacinta');

    expect(answer.body).toEqual({ ...PUBLIC, pickupAddress: PICKUP_ADDRESS });
  });

  it('AREA-74 VITR-67 keeps the address to itself while the pickup is off', async () => {
    // A published store needs another way of receiving before the pickup goes off.
    await addArea(stores.a);
    const off = await api.send('PUT', '/store/pickup', {
      cookie: owner.cookie,
      body: { isEnabled: false },
    });
    expect(off.status).toBe(204);

    const answer = await visit('casa-jacinta');

    expect(answer.body).toEqual({ ...PUBLIC, isDeliveryOffered: true, pickupAddress: null });
  });

  it('AREA-74 answers no address for a store that saved none', async () => {
    // Without an address, a published store delivers and has the pickup off.
    await api.database.queryAsSuperuser(
      'UPDATE tenants SET pickup_address = NULL, is_pickup_enabled = false WHERE id = $1',
      [stores.a],
    );

    const answer = await visit('casa-jacinta');

    expect(answer.body).toEqual({ ...PUBLIC, pickupAddress: null });
  });

  it('HORA-22 HORA-23 says that the store delivers only while an area is on', async () => {
    await addArea(stores.a, false);

    expect((await visit('casa-jacinta')).body).toMatchObject({ isDeliveryOffered: false });

    await api.database.queryAsSuperuser('UPDATE delivery_zones SET is_active = true');

    expect((await visit('casa-jacinta')).body).toEqual({
      ...PUBLIC,
      isDeliveryOffered: true,
      pickupAddress: PICKUP_ADDRESS,
    });
  });

  it('HORA-23 does not count the area of another store', async () => {
    await addArea(stores.b);

    expect((await visit('casa-jacinta')).body).toMatchObject({ isDeliveryOffered: false });
  });

  it('VITR-13 VITR-14 VITR-70 answers the same 404 for every store that is not public', async () => {
    await save({ slug: 'jacinta-flores' });

    const unknown = await rawVisit('nao-existe');
    const old = await rawVisit('casa-jacinta');
    const unpublished = await rawVisit('loja-b');
    const notAnAddress = await rawVisit('Casa%20Jacinta');

    expect(unknown.status).toBe(404);
    expect(JSON.parse(unknown.body)).toEqual(NOT_FOUND);
    expect([old, unpublished, notAnAddress]).toEqual([unknown, unknown, unknown]);
  });

  it('VITR-92 keeps the id of a store that changes its address', async () => {
    await save({ slug: 'jacinta-flores' });

    const answer = await visit('jacinta-flores');

    expect(answer.body).toEqual({ ...PUBLIC, pickupAddress: PICKUP_ADDRESS });
  });

  it('VITR-50 VITR-71 closes the profile on unpublishing, and changes nothing else', async () => {
    const before = await readEveryTable();

    await setPublished(false);

    expect(await visit('casa-jacinta')).toMatchObject({ status: 404, body: NOT_FOUND });
    const after = await readEveryTable();
    const tenants = before.tenants!.map((row) =>
      row.id === stores.a ? { ...row, is_published: false } : row,
    );
    // The order of the rows follows their text, which the change may move.
    expect(after).toEqual({ ...before, tenants: expect.arrayContaining(tenants) });
    expect(after.tenants).toHaveLength(tenants.length);
  });
});
