import { Controller, HttpCode, Post } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ItemsController } from './item-routes.js';
import { StoreApi, type Person } from './store-api.js';
import { createTestTables, createTwoStores, type TwoStores } from './tenant-tables.js';

interface MemberList {
  items: { userId: string; name: string; email: string; role: string; isCurrentUser: boolean }[];
  page: number;
  pageSize: number;
  totalItems: number;
}

let writes = 0;

/** A write that staff may do, which the item routes do not have. */
@Controller('notes')
class NotesController {
  @Post()
  @HttpCode(204)
  create(): void {
    writes += 1;
  }
}

describe('the team of a store', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;
  let ownerOfB: Person;

  beforeAll(async () => {
    // Routes of a store, to try to read and to write after being removed.
    api = await StoreApi.start([ItemsController, NotesController]);
    await createTestTables(api.database);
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

  const remove = (userId: string, person = owner) =>
    api.send('DELETE', `/team/members/${userId}`, { cookie: person.cookie });
  const readRevokedAt = async ({ userId }: Person) =>
    (await api.service.client.membership.findFirstOrThrow({ where: { userId } })).revokedAt;

  it('TEAM-50 answers 403 to the next read and write of the removed person', async () => {
    const read = () => api.send('GET', '/items', { cookie: staff.cookie });
    const write = () => api.send('POST', '/notes', { cookie: staff.cookie });
    expect([(await read()).status, (await write()).status]).toEqual([200, 204]);

    const answer = await remove(staff.userId);

    expect(answer).toMatchObject({ status: 204, text: '' });
    for (const next of [await read(), await write()]) {
      expect(next).toMatchObject({ status: 403, body: { code: 'NO_ACTIVE_STORE' } });
    }
    expect(writes).toBe(1);
    expect((await readList()).totalItems).toBe(1);
  });

  it('TEAM-53 answers the same when repeated and keeps the first date', async () => {
    await remove(staff.userId);
    const first = await readRevokedAt(staff);

    const again = await remove(staff.userId);

    expect(again.status).toBe(204);
    expect(first).not.toBeNull();
    expect(await readRevokedAt(staff)).toEqual(first);
  });

  it('TEAM-52 answers the same 404 to a person of another store, to nobody and to a bad id', async () => {
    const answers = [];
    for (const id of [ownerOfB.userId, '0197a1b2-0000-7000-8000-000000000000', 'marina']) {
      const { status, text } = await remove(id);
      answers.push({ status, text });
    }

    expect(answers[0]).toMatchObject({ status: 404 });
    expect(answers).toEqual([answers[0], answers[0], answers[0]]);
    expect(await readRevokedAt(ownerOfB)).toBeNull();
  });

  it('TEAM-51 does not remove the owner', async () => {
    expect(await remove(owner.userId)).toMatchObject({
      status: 409,
      body: { code: 'CANNOT_REMOVE_OWNER' },
    });
    expect(await readRevokedAt(owner)).toBeNull();
  });

  it('TEAM-27 does not let staff remove anyone', async () => {
    expect((await remove(staff.userId, staff)).status).toBe(403);
    expect((await api.send('DELETE', `/team/members/${staff.userId}`)).status).toBe(401);
    expect(await readRevokedAt(staff)).toBeNull();
  });

  it('TEAM-54 keeps the account and the invitations that the person made', async () => {
    const now = new Date();
    await api.service.client.invitation.create({
      data: {
        id: '0197a1b2-0000-7000-8000-000000000001',
        tenantId: stores.a,
        email: 'andre@example.com',
        invitedBy: staff.userId,
        tokenHash: new Uint8Array(32),
        createdAt: now,
        expiresAt: new Date(now.getTime() + 60_000),
      },
    });

    await remove(staff.userId);

    expect(await api.service.client.user.count({ where: { id: staff.userId } })).toBe(1);
    expect(await api.service.client.invitation.count({ where: { invitedBy: staff.userId } })).toBe(
      1,
    );
  });

  it('TEAM-52 TEAM-53 keeps the membership in another store when the removal is repeated', async () => {
    await remove(staff.userId);
    await api.service.client.membership.create({
      data: { tenantId: stores.b, userId: staff.userId, role: 'staff' },
    });

    expect((await remove(staff.userId)).status).toBe(204);

    const inB = await api.service.client.membership.findFirstOrThrow({
      where: { tenantId: stores.b, userId: staff.userId },
    });
    expect(inB.revokedAt).toBeNull();
  });
});
