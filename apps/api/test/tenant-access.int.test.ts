import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createItem, ItemsController, StorefrontItemsController } from './item-routes.js';
import { StoreApi, type Answer, type Person } from './store-api.js';
import { createTestTables, createTwoStores, type TwoStores } from './tenant-tables.js';

const MISSING = '0197a1b2-0000-7000-8000-000000000000';
const NOT_FOUND = '{"code":"NOT_FOUND","message":"Not found"}';

describe('access to another store', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let marina: Person;
  let ana: Person;
  let itemOfA: string;
  let itemOfB: string;

  beforeAll(async () => {
    api = await StoreApi.start([ItemsController, StorefrontItemsController]);
    await createTestTables(api.database);
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    marina = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    ana = await api.signUp('Ana Souza', { tenantId: stores.b, role: 'owner' });
    itemOfA = await api.service.withTenant(stores.a, (tx) => createItem(tx, 'rosas de A'));
    itemOfB = await api.service.withTenant(stores.b, (tx) => createItem(tx, 'rosas de B'));
  });

  afterAll(async () => {
    await api?.stop();
  });

  const read = (person: Person, id: string) => api.send('GET', `/items/${id}`, person);
  const rename = ({ cookie }: Person, id: string) =>
    api.send('PATCH', `/items/${id}`, { cookie, body: { name: 'tulipas' } });

  /** Byte by byte, so that nothing in the answer tells one case from the other. */
  function expectSameNotFound(answers: Answer[]): void {
    for (const { status, text } of answers) {
      expect({ status, text }).toEqual({ status: 404, text: NOT_FOUND });
    }
  }

  it('AUTH-36 answers the same to a resource of another store, a missing and a malformed one', async () => {
    const answers = [];
    for (const id of [itemOfB, MISSING, 'malformed']) answers.push(await read(marina, id));

    expectSameNotFound(answers);
    expectSameNotFound([await read(ana, itemOfA)]);
    // The resource exists, for who takes part in its store.
    expect((await read(ana, itemOfB)).body).toEqual({ id: itemOfB, name: 'rosas de B' });
  });

  it('AUTH-37 answers 404 to a change in another store, and leaves the resource as it was', async () => {
    const answers = [];
    for (const id of [itemOfB, MISSING, 'malformed']) answers.push(await rename(marina, id));

    expectSameNotFound(answers);
    expect((await read(ana, itemOfB)).body).toEqual({ id: itemOfB, name: 'rosas de B' });
    expect((await rename(ana, itemOfB)).body).toEqual({ id: itemOfB, name: 'tulipas' });
  });

  describe('in the storefront', () => {
    beforeEach(() =>
      api.database.query(
        'florize_migrator',
        `UPDATE tenants SET is_published = true, phone = '41900000210', pickup_address = 'Rua A, 1'
         WHERE slug = 'loja-a'`,
      ),
    );

    const visit = (slug: string, cookie?: string) =>
      api.send('GET', `/stores/${slug}/items`, { cookie });

    it('AUTH-42 takes the store from the address, even for who works in another one', async () => {
      const items = [{ id: itemOfA, name: 'rosas de A' }];

      expect(await visit('loja-a')).toMatchObject({ status: 200, body: items });
      expect((await visit('loja-a', ana.cookie)).body).toEqual(items);
    });

    it('AUTH-42 answers the same to a store that is not published and to one that does not exist', async () => {
      expectSameNotFound([
        await visit('loja-b'),
        // Not even to its owner.
        await visit('loja-b', ana.cookie),
        await visit('nao-existe'),
        await visit('Loja%20A'),
        await visit('loja-a%00'),
      ]);
    });
  });
});
