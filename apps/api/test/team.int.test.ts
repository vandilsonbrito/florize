import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

interface MemberList {
  items: { userId: string; name: string; email: string; role: string; isCurrentUser: boolean }[];
  page: number;
  pageSize: number;
  totalItems: number;
}

describe('the team of a store', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;
  let ownerOfB: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    staff = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    ownerOfB = await api.signUp('Bruna Alves', { tenantId: stores.b, role: 'owner' });
  });

  afterAll(async () => {
    await api?.stop();
  });

  const list = async (query = '', person = owner) =>
    api.send('GET', `/team/members${query}`, { cookie: person.cookie });
  const readList = async (query = '', person = owner) =>
    (await list(query, person)).body as MemberList;

  const readEmail = async (person: Person) =>
    (await api.service.client.user.findUniqueOrThrow({ where: { id: person.userId } })).email;

  it('TEAM-16 lists only the active people of the own store, with the owner first', async () => {
    const removed = await api.signUp('Carla Dias', { tenantId: stores.a, role: 'staff' });
    await api.changeMembership(removed, 'revoked_at = now()');

    const answer = await list();

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      items: [
        {
          userId: owner.userId,
          name: 'Marina Lopes',
          email: await readEmail(owner),
          role: 'owner',
          isCurrentUser: true,
        },
        {
          userId: staff.userId,
          name: 'Tiago Reis',
          email: await readEmail(staff),
          role: 'staff',
          isCurrentUser: false,
        },
      ],
      page: 1,
      pageSize: 20,
      totalItems: 2,
    });
    expect((await readList('', ownerOfB)).items.map(({ name }) => name)).toEqual(['Bruna Alves']);
  });

  it('TEAM-25 gives 100 of 101 people in the first page and one in the second', async () => {
    const people = await api.service.client.user.createManyAndReturn({
      data: Array.from({ length: 99 }, (_, index) => ({
        name: `Pessoa ${index}`,
        email: `equipe-${index}@example.com`,
        passwordHash: 'unused',
      })),
      select: { id: true },
    });
    await api.service.client.membership.createMany({
      data: people.map(({ id }) => ({ tenantId: stores.a, userId: id, role: 'staff' })),
    });

    const first = await readList('?page=1&pageSize=100');
    const second = await readList('?page=2&pageSize=100');

    expect([first.items.length, first.totalItems]).toEqual([100, 101]);
    expect([second.items.length, second.page]).toEqual([1, 2]);
    const ids = [...first.items, ...second.items].map(({ userId }) => userId);
    expect(new Set(ids).size).toBe(101);
    expect(first.items[0]!.userId).toBe(owner.userId);
  });

  it('TEAM-25 turns a page size of 500 into 100', async () => {
    expect((await readList('?pageSize=500')).pageSize).toBe(100);
  });

  it.each(['?page=0', '?page=x', '?pageSize=0', '?page=1.5', '?page=99999999999999999999'])(
    'TEAM-25 refuses %s',
    async (query) => {
      expect((await list(query)).status).toBe(422);
    },
  );

  it('TEAM-27 gives nothing of the team to staff or to someone without a session', async () => {
    const asStaff = await list('', staff);
    expect(asStaff).toMatchObject({
      status: 403,
      body: { code: 'FORBIDDEN', message: 'Not allowed' },
    });
    expect(asStaff.text).not.toContain('Marina');

    expect((await api.send('GET', '/team/members')).status).toBe(401);
  });
});
