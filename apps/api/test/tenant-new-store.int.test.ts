import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores } from './tenant-tables.js';

const VALID = { storeName: 'Casa das Flores', slug: 'casa-das-flores' };

describe('POST /stores', () => {
  let api: StoreApi;
  let bia: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    bia = await api.signUp('Bia Ramos');
    api.app.clearLogs();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const createStore = ({ cookie }: Partial<Person>, changes: object = {}) =>
    api.send('POST', '/stores', { cookie, body: { ...VALID, ...changes } });

  const countStores = () => api.service.client.tenant.count();

  const findMemberships = ({ userId }: Person) =>
    api.service.client.membership.findMany({
      where: { userId, revokedAt: null },
      select: { role: true, tenant: { select: { name: true, slug: true } } },
    });

  const OWNER_OF_THE_NEW_STORE = {
    role: 'owner',
    tenant: { name: 'Casa das Flores', slug: 'casa-das-flores' },
  };

  it('AUTH-64 creates the store for the account of the session, as its owner', async () => {
    const ana = await api.signUp('Ana Souza');

    expect(await createStore(bia, { userId: ana.userId, ownerId: ana.userId })).toMatchObject({
      status: 201,
      text: '',
      setCookie: null,
    });

    expect(await findMemberships(bia)).toEqual([OWNER_OF_THE_NEW_STORE]);
    expect(await findMemberships(ana)).toEqual([]);
    expect(await api.service.client.user.count()).toBe(2);
  });

  it('AUTH-64 accepts who had the membership of another store revoked', async () => {
    const { a } = await createTwoStores(api.service);
    const tiago = await api.signUp('Tiago Reis', { tenantId: a, role: 'staff' });
    await api.changeMembership(tiago, 'revoked_at = now()');

    expect((await createStore(tiago)).status).toBe(201);

    expect(await findMemberships(tiago)).toEqual([OWNER_OF_THE_NEW_STORE]);
  });

  it('AUTH-64 records the new store', async () => {
    await createStore(bia);

    const record = await api.app.waitForLog(({ msg }) => msg === 'store created');
    const store = await api.service.client.tenant.findFirst({ select: { id: true } });
    expect(record).toMatchObject({ tenantId: store?.id, userId: bia.userId });
  });

  it('AUTH-64 asks for a session', async () => {
    expect(await createStore({})).toMatchObject({
      status: 401,
      body: { code: 'UNAUTHENTICATED' },
    });
    expect(await countStores()).toBe(0);
  });

  it('AUTH-06 answers 422 with one error for each invalid field, and creates nothing', async () => {
    expect(await createStore(bia, { storeName: ' ', slug: 'ab' })).toMatchObject({
      status: 422,
      body: {
        fields: [
          { path: 'storeName', code: 'REQUIRED' },
          { path: 'slug', code: 'TOO_SHORT' },
        ],
      },
    });
    expect(await countStores()).toBe(0);
  });

  it('AUTH-07 refuses the address of another store, and creates nothing', async () => {
    await createTwoStores(api.service);

    expect(await createStore(bia, { slug: 'loja-a' })).toMatchObject({
      status: 409,
      body: { code: 'SLUG_TAKEN', fields: [{ path: 'slug', code: 'SLUG_TAKEN' }] },
    });
    expect(await countStores()).toBe(2);
    expect(await findMemberships(bia)).toEqual([]);
  });

  it.each(['owner', 'staff'] as const)(
    'AUTH-65 refuses who already takes part in a store as %s, and creates nothing',
    async (role) => {
      const { a } = await createTwoStores(api.service);
      const person = await api.signUp('Marina Lopes', { tenantId: a, role });

      // Also with an address in use: to choose another one would not help.
      for (const slug of ['casa-das-flores', 'loja-b']) {
        const { status, body } = await createStore(person, { slug });
        expect(status).toBe(409);
        expect(body).toEqual({
          code: 'ALREADY_HAS_STORE',
          message: 'Conflict with the current state',
        });
      }
      expect(await countStores()).toBe(2);
      expect(await findMemberships(person)).toMatchObject([{ role, tenant: { slug: 'loja-a' } }]);
    },
  );

  it('AUTH-65 creates one store when the same account asks several times at once', async () => {
    const slugs = ['loja-1', 'loja-2', 'loja-3', 'loja-4', 'loja-5'];

    const answers = await Promise.all(slugs.map((slug) => createStore(bia, { slug })));

    const refused = answers.filter(({ status }) => status !== 201);
    expect(refused).toHaveLength(4);
    for (const answer of refused) {
      expect(answer).toMatchObject({ status: 409, body: { code: 'ALREADY_HAS_STORE' } });
    }
    expect(await countStores()).toBe(1);
    expect(await findMemberships(bia)).toHaveLength(1);
  });

  it('AUTH-71 leaves one active membership when an invitation is accepted at the same time', async () => {
    const { a } = await createTwoStores(api.service);

    for (let round = 1; round <= 10; round += 1) {
      const person = await api.signUp(`Person ${round}`);
      const acceptInvitation = api.database
        .query(
          'florize_app',
          `INSERT INTO memberships (tenant_id, user_id, role) VALUES ($1, $2, 'staff')`,
          [a, person.userId],
        )
        .then(
          () => 'accepted',
          () => 'refused',
        );
      const [{ status }, invitation] = await Promise.all([
        createStore(person, { slug: `loja-${round}` }),
        acceptInvitation,
      ]);

      expect([status, invitation]).toEqual(status === 201 ? [201, 'refused'] : [409, 'accepted']);
      expect(await findMemberships(person)).toHaveLength(1);
    }
    expect(await findStoresWithoutOwner()).toEqual([]);
  });

  it('AUTH-71 undoes the store when the invitation is accepted halfway through', async () => {
    const { a } = await createTwoStores(api.service);
    let answer;

    await api.service.inTransaction(async ({ client }) => {
      await client.membership.create({ data: { tenantId: a, userId: bia.userId, role: 'staff' } });
      answer = createStore(bia);
      await waitForBlockedWrite();
    });

    expect(await answer).toMatchObject({ status: 409, body: { code: 'ALREADY_HAS_STORE' } });
    expect(await findMemberships(bia)).toMatchObject([{ role: 'staff' }]);
    expect(await countStores()).toBe(2);
  });

  /** The two of `createTwoStores` have none on purpose. */
  const findStoresWithoutOwner = () =>
    api.service.client.tenant.findMany({
      where: { memberships: { none: { role: 'owner' } }, slug: { notIn: ['loja-a', 'loja-b'] } },
    });

  async function waitForBlockedWrite(): Promise<void> {
    await expect
      .poll(
        () =>
          api.database.query(
            'florize_migrator',
            `SELECT 1 FROM pg_locks WHERE NOT granted AND locktype = 'transactionid'`,
          ),
        { timeout: 4_000 },
      )
      .toHaveLength(1);
  }
});
