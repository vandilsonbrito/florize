import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const NEW_STORE_A = {
  name: 'Loja A',
  slug: 'loja-a',
  phone: null,
  pickupAddress: null,
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
  isPublished: false,
};

describe('store settings', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    staff = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    api.app.clearLogs();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const read = ({ cookie }: Person, query = '') =>
    api.send('GET', `/store/settings${query}`, { cookie });

  it('CONF-18 starts a new store with the Sao Paulo time zone and 30 days', async () => {
    expect(await read(owner)).toMatchObject({ status: 200, body: NEW_STORE_A });
  });

  it('CONF-02 answers the saved values of the store of who asks', async () => {
    const saved = {
      phone: '41900000210',
      pickupAddress: 'Rua das Camélias, 210',
      timezone: 'America/Manaus',
      maxAdvanceDays: 10,
      isPublished: true,
    };
    await api.service.client.tenant.update({ where: { id: stores.a }, data: saved });

    expect((await read(owner)).body).toEqual({ ...NEW_STORE_A, ...saved });
  });

  it('CONF-16 answers 403 to staff and 401 without a session', async () => {
    expect(await read(staff)).toMatchObject({
      status: 403,
      body: { code: 'FORBIDDEN', message: 'Not allowed' },
    });
    expect((await api.send('GET', '/store/settings')).status).toBe(401);
  });

  it('CONF-17 answers 404 for the settings of another store', async () => {
    // The route of the own store exists, so the 404 below is about the other one.
    expect((await read(owner)).status).toBe(200);

    for (const store of [stores.b, 'loja-b']) {
      for (const path of [
        `/stores/${store}/settings`,
        `/store/${store}/settings`,
        `/store/settings/${store}`,
      ]) {
        expect(await api.send('GET', path, owner), path).toMatchObject({
          status: 404,
          body: NOT_FOUND,
        });
      }
    }
  });

  it('CONF-17 ignores a store id in the query', async () => {
    const answer = await read(owner, `?tenantId=${stores.b}&id=${stores.b}&slug=loja-b`);

    expect(answer).toMatchObject({ status: 200, body: NEW_STORE_A });
  });
});
