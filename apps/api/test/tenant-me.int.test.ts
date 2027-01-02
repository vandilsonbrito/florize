import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const TIMEZONE = 'America/Sao_Paulo';

describe('GET /me', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let marina: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    marina = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    await api.signUp('Ana Souza', { tenantId: stores.b, role: 'owner' });
  });

  afterAll(async () => {
    await api?.stop();
  });

  const readMe = ({ cookie }: Partial<Person>) => api.send('GET', '/me', { cookie });

  // `toEqual` on the whole body also proves that there is no e-mail, id or data of the session.
  it('AUTH-51 PEDI-01 tells the person, the store with its time zone, and the role', async () => {
    expect(await readMe(marina)).toMatchObject({ status: 200 });
    expect((await readMe(marina)).body).toEqual({
      user: { name: 'Marina Lopes' },
      store: {
        name: 'Loja A',
        slug: 'loja-a',
        role: 'owner',
        ownerName: 'Marina Lopes',
        timezone: TIMEZONE,
        isPublished: false,
      },
    });
  });

  it('AUTH-48 tells a staff member the name of the owner of the store', async () => {
    const tiago = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });

    expect((await readMe(tiago)).body).toEqual({
      user: { name: 'Tiago Reis' },
      store: {
        name: 'Loja A',
        slug: 'loja-a',
        role: 'staff',
        ownerName: 'Marina Lopes',
        timezone: TIMEZONE,
        isPublished: false,
      },
    });
  });

  it('MARC-22 MARC-24 tells owner and staff if the store is published now', async () => {
    const tiago = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    const publish = (isPublished: boolean) =>
      api.service.client.tenant.update({
        where: { id: stores.a },
        data: { isPublished, phone: '41900000210', pickupAddress: 'Rua das Camélias, 210' },
      });

    for (const isPublished of [true, false]) {
      await publish(isPublished);

      for (const person of [marina, tiago]) {
        expect((await readMe(person)).body).toMatchObject({ store: { isPublished } });
      }
    }
  });

  it('AUTH-63 tells that the person has no store', async () => {
    const bia = await api.signUp('Bia Ramos');

    const { status, body } = await readMe(bia);

    expect(status).toBe(200);
    expect(body).toEqual({ user: { name: 'Bia Ramos' }, store: null });
  });

  it('AUTH-63 tells the same after the membership is revoked', async () => {
    const tiago = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    await api.changeMembership(tiago, 'revoked_at = now()');

    expect((await readMe(tiago)).body).toEqual({ user: { name: 'Tiago Reis' }, store: null });
  });

  it('AUTH-34 answers 401 without a session', async () => {
    expect(await readMe({})).toMatchObject({ status: 401, body: { code: 'UNAUTHENTICATED' } });
  });
});
