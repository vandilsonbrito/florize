import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionsService } from '../src/identity/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { createLinkToken, hashLinkToken } from '../src/shared/links/link-token.js';
import { OutboxService } from '../src/shared/outbox/outbox.service.js';
import { InvitationsService } from '../src/tenants/invitations.service.js';
import { StoreApi, type Person } from './store-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const DAY = 24 * 60 * 60 * 1_000;
const EMAIL = 'andre@example.com';

interface InvitationList {
  items: { id: string; email: string }[];
  totalItems: number;
}

describe('invitations of a store', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;
  let ownerOfB: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query(
      'florize_migrator',
      'TRUNCATE tenants, users, outbox_messages CASCADE',
    );
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    staff = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    ownerOfB = await api.signUp('Bruna Alves', { tenantId: stores.b, role: 'owner' });
    api.app.clearLogs();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await api?.stop();
  });

  /** A session opened now: the one of the start of the test would have ended with the days. */
  async function signInAgain({ userId }: Person): Promise<Person> {
    const { token } = await api.service.inTransaction((tx) =>
      api.app.app.get(SessionsService).open(tx, userId),
    );
    return { userId, cookie: `__Host-florize_session=${token}` };
  }

  const invite = (email: unknown = EMAIL, person = owner) =>
    api.send('POST', '/team/invitations', { cookie: person.cookie, body: { email } });
  const readList = async (person = owner) =>
    (await api.send('GET', '/team/invitations', { cookie: person.cookie })).body as InvitationList;
  const readRows = () => api.service.client.invitation.findMany({ orderBy: { createdAt: 'asc' } });
  const readTasks = () => api.service.client.outboxMessage.findMany();

  const readEmail = async ({ userId }: Person) =>
    (await api.service.client.user.findUniqueOrThrow({ where: { id: userId } })).email;

  it('TEAM-19 TEAM-23 creates an invitation of 7 days, with its e-mail task, and no token', async () => {
    const now = new Date('2027-01-10T12:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'], now });

    const answer = await invite('  Andre@Example.COM ', await signInAgain(owner));

    const [row] = await readRows();
    expect(answer).toMatchObject({ status: 201, body: { id: row!.id, email: EMAIL } });
    expect(Object.keys(answer.body as object)).toEqual(['id', 'email']);
    expect(row).toMatchObject({ tenantId: stores.a, invitedBy: owner.userId, createdAt: now });
    expect(row!.expiresAt).toEqual(new Date(now.getTime() + 7 * DAY));
    const token = createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', row!.id);
    expect(Buffer.from(row!.tokenHash)).toEqual(Buffer.from(hashLinkToken(token)));
    expect(answer.text).not.toContain(token);
    expect(await readTasks()).toMatchObject([
      { type: 'invitation.email', recordId: row!.id, tenantId: stores.a },
    ]);
  });

  it('TEAM-21 answers the same whether the e-mail has no account, no store or another store', async () => {
    const withoutStore = await readEmail(await api.signUp('Sem Loja'));
    const inOtherStore = await readEmail(ownerOfB);

    const answers = [];
    for (const email of ['ninguem@example.com', withoutStore, inOtherStore]) {
      const { status, text } = await invite(email);
      const { id } = JSON.parse(text) as { id: string };
      answers.push({ status, text: text.replace(id, 'ID').replace(email, 'EMAIL') });
    }

    expect(answers[0]!.status).toBe(201);
    expect(answers).toEqual([answers[0], answers[0], answers[0]]);
    expect((await readList()).totalItems).toBe(3);
    expect(await readTasks()).toHaveLength(3);
  });

  it('TEAM-77 refuses who is already in the team, and accepts who was removed', async () => {
    const email = await readEmail(staff);

    expect(await invite(email.toUpperCase())).toMatchObject({
      status: 409,
      body: { code: 'ALREADY_IN_TEAM', fields: [{ path: 'email', code: 'ALREADY_IN_TEAM' }] },
    });
    expect(await readRows()).toEqual([]);

    await api.changeMembership(staff, 'revoked_at = now()');
    expect((await invite(email)).status).toBe(201);
  });

  it('TEAM-78 refuses a second open invitation of the same store, not of another', async () => {
    await invite();

    expect(await invite('ANDRE@example.com')).toMatchObject({
      status: 409,
      body: { code: 'INVITATION_OPEN', fields: [{ path: 'email', code: 'INVITATION_OPEN' }] },
    });
    expect((await invite(EMAIL, ownerOfB)).status).toBe(201);
    expect(await readRows()).toHaveLength(2);
    expect(await readTasks()).toHaveLength(2);
  });

  it('TEAM-79 creates one of two invitations sent at the same time, 20 times', async () => {
    for (let round = 0; round < 20; round += 1) {
      const email = `pessoa-${round}@example.com`;

      const statuses = await Promise.all([invite(email), invite(email)]);

      expect(statuses.map(({ status }) => status).sort(), `round ${round}`).toEqual([201, 409]);
    }
    expect(await readRows()).toHaveLength(20);
    expect(await readTasks()).toHaveLength(20);
  });

  it('TEAM-76 TEAM-87 drops an invitation at 7 days and lets the e-mail be invited again', async () => {
    const start = new Date('2027-01-10T12:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    await invite(EMAIL, await signInAgain(owner));

    vi.setSystemTime(start.getTime() + 7 * DAY - 1);
    const before = await readList(await signInAgain(owner));
    expect([before.totalItems, before.items.length]).toEqual([1, 1]);

    vi.setSystemTime(start.getTime() + 7 * DAY);
    const person = await signInAgain(owner);
    const after = await readList(person);
    expect([after.totalItems, after.items]).toEqual([0, []]);

    expect((await invite(EMAIL, person)).status).toBe(201);
    const rows = await readRows();
    expect(rows.map(({ replacedAt }) => replacedAt !== null)).toEqual([true, false]);
    expect((await readList(person)).totalItems).toBe(1);
  });

  it('TEAM-02 leaves no invitation, and no record of one, when the transaction fails', async () => {
    const created = () => api.app.logs().filter(({ msg }) => msg === 'invitation created');
    const { id } = (await invite('antes@example.com')).body as { id: string };
    expect(created()).toHaveLength(1);
    const rows = await readRows();
    api.app.clearLogs();
    // Everything is written, and then the transaction is undone, as when the commit fails.
    const database = api.app.app.get(DatabaseService);
    const inTransaction = database.inTransaction.bind(database);
    vi.spyOn(database, 'inTransaction').mockImplementation((work) =>
      inTransaction(async (tx) => {
        await work(tx);
        throw new Error('commit failed');
      }),
    );

    const invited = await invite();
    const resent = await api.send('POST', `/team/invitations/${id}/resend`, {
      cookie: owner.cookie,
    });

    expect([invited.status, resent.status]).toEqual([500, 500]);
    expect(await readRows()).toEqual(rows);
    expect(created()).toEqual([]);
  });

  it('TEAM-02 undoes the invitation when the task cannot be saved', async () => {
    vi.spyOn(api.app.app.get(OutboxService), 'add').mockRejectedValue(new Error('no task'));

    expect((await invite()).status).toBe(500);

    expect(await readRows()).toEqual([]);
  });

  it.each(['', 'andre', `${'a'.repeat(250)}@example.com`, null])(
    'TEAM-22 refuses the e-mail "%s"',
    async (email) => {
      const answer = await invite(email);

      expect(answer).toMatchObject({ status: 422, body: { fields: [{ path: 'email' }] } });
      expect(await readRows()).toEqual([]);
    },
  );

  it('TEAM-25 lists the open ones of the own store, oldest first, by page', async () => {
    await invite('um@example.com');
    await invite('dois@example.com');
    await invite('de-b@example.com', ownerOfB);

    const list = await readList();
    const second = await api.send('GET', '/team/invitations?page=2&pageSize=1', {
      cookie: owner.cookie,
    });

    expect(list).toMatchObject({ page: 1, pageSize: 20, totalItems: 2 });
    expect(list.items.map((item) => Object.keys(item))).toEqual([
      ['id', 'email'],
      ['id', 'email'],
    ]);
    expect(list.items.map(({ email }) => email)).toEqual(['um@example.com', 'dois@example.com']);
    expect(second.body).toMatchObject({ items: [{ email: 'dois@example.com' }], totalItems: 2 });
  });

  it('TEAM-27 does not let staff invite or list', async () => {
    expect((await invite(EMAIL, staff)).status).toBe(403);
    expect((await api.send('GET', '/team/invitations', { cookie: staff.cookie })).status).toBe(403);
    expect((await api.send('GET', '/team/invitations')).status).toBe(401);
    expect(await readRows()).toEqual([]);
  });

  it('TEAM-70 writes neither the e-mail nor the token in the log', async () => {
    await invite();
    await invite();
    const [row] = await readRows();

    expect(api.app.rawLogs()).not.toContain(EMAIL);
    expect(api.app.rawLogs()).not.toContain(
      createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', row!.id),
    );
  });

  it('TEAM-20 tells who receives the e-mail of an open invitation, and only of the store', async () => {
    const { id } = (await invite()).body as { id: string };
    const invitations = api.app.app.get(InvitationsService);

    expect(await invitations.findEmail(stores.a, id)).toEqual({
      email: EMAIL,
      inviterName: 'Marina Lopes',
      storeName: 'Loja A',
    });
    expect(await invitations.findEmail(stores.b, id)).toBeNull();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 7 * DAY });
    expect(await invitations.findEmail(stores.a, id)).toBeNull();
  });

  const inviteId = async (email = EMAIL, person = owner) =>
    ((await invite(email, person)).body as { id: string }).id;
  const resend = (id: string, person = owner) =>
    api.send('POST', `/team/invitations/${id}/resend`, { cookie: person.cookie });
  const cancel = (id: string, person = owner) =>
    api.send('DELETE', `/team/invitations/${id}`, { cookie: person.cookie });
  const readRow = (id: string) =>
    api.service.client.invitation.findUniqueOrThrow({ where: { id } });
  const end = (id: string, data: { acceptedAt?: Date; cancelledAt?: Date; replacedAt?: Date }) =>
    api.service.client.invitation.update({ where: { id }, data });
  /** An invitation created already expired, as one of days ago. */
  const inviteExpired = async () => {
    const id = '0197a1b2-0000-7000-8000-000000000009';
    const createdAt = new Date(Date.now() - 8 * DAY);
    await api.service.client.invitation.create({
      data: {
        id,
        tenantId: stores.a,
        email: EMAIL,
        invitedBy: owner.userId,
        tokenHash: new Uint8Array(32),
        createdAt,
        expiresAt: new Date(createdAt.getTime() + 7 * DAY),
      },
    });
    return id;
  };
  const CHANGED = { status: 409, body: { code: 'INVITATION_CHANGED' } };

  it('TEAM-16 lists only active people and open invitations of the own store', async () => {
    const removed = await api.signUp('Carla Dias', { tenantId: stores.a, role: 'staff' });
    await api.changeMembership(removed, 'revoked_at = now()');
    for (const ending of ['acceptedAt', 'cancelledAt', 'replacedAt']) {
      await end(await inviteId(`${ending}@example.com`), { [ending]: new Date() });
    }
    await inviteExpired();
    await inviteId('de-b@example.com', ownerOfB);
    const id = await inviteId('aberto@example.com');

    const people = await api.send('GET', '/team/members', { cookie: owner.cookie });

    const { items } = people.body as { items: { name: string }[] };
    expect(items.map(({ name }) => name)).toEqual(['Marina Lopes', 'Tiago Reis']);
    expect((await readList()).items).toEqual([{ id, email: 'aberto@example.com' }]);
  });

  it('TEAM-24 TEAM-74 resends as a new invitation of 7 days from now, with a task', async () => {
    const first = await inviteExpired();
    await api.database.query(
      'florize_migrator',
      `UPDATE invitations SET expires_at = now() + interval '1 hour'`,
    );
    const before = Date.now();

    const answer = await resend(first);

    const { id } = answer.body as { id: string };
    expect(answer).toMatchObject({ status: 201, body: { email: EMAIL } });
    expect(Object.keys(answer.body as object)).toEqual(['id', 'email']);
    expect(id).not.toBe(first);
    const row = await readRow(id);
    expect(row.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(7 * DAY);
    expect((await readRow(first)).replacedAt).not.toBeNull();
    expect(await readTasks()).toMatchObject([{ type: 'invitation.email', recordId: id }]);
    expect((await readList()).items).toEqual([{ id, email: EMAIL }]);
  });

  it('TEAM-24 creates one invitation when two resends arrive together, 20 times', async () => {
    for (let round = 0; round < 20; round += 1) {
      const id = await inviteId(`pessoa-${round}@example.com`);

      const statuses = await Promise.all([resend(id), resend(id)]);

      expect(statuses.map(({ status }) => status).sort(), `round ${round}`).toEqual([201, 409]);
    }
    expect(await readRows()).toHaveLength(40);
    expect(await readTasks()).toHaveLength(40);
  });

  it.each(['acceptedAt', 'cancelledAt', 'replacedAt', 'expiry'])(
    'TEAM-80 does not resend an invitation ended by %s',
    async (ending) => {
      const id = ending === 'expiry' ? await inviteExpired() : await inviteId();
      if (ending !== 'expiry') await end(id, { [ending]: new Date() });
      const tasks = await readTasks();
      const rows = await readRows();

      expect(await resend(id)).toMatchObject(CHANGED);

      expect(await readTasks()).toEqual(tasks);
      expect(await readRows()).toEqual(rows);
    },
  );

  it('TEAM-83 TEAM-85 cancels, takes out of the list and answers the same when repeated', async () => {
    const id = await inviteId();

    const first = await cancel(id);
    const { cancelledAt } = await readRow(id);
    const again = await cancel(id);

    expect([first.status, again.status]).toEqual([204, 204]);
    expect(cancelledAt).not.toBeNull();
    expect((await readRow(id)).cancelledAt).toEqual(cancelledAt);
    expect((await readList()).totalItems).toBe(0);
  });

  it('TEAM-83 cancels an expired invitation too', async () => {
    const id = await inviteExpired();

    expect((await cancel(id)).status).toBe(204);
    expect((await readRow(id)).cancelledAt).not.toBeNull();
  });

  it.each(['acceptedAt', 'replacedAt'])(
    'TEAM-84 does not cancel an invitation ended by %s',
    async (ending) => {
      const id = await inviteId();
      await end(id, { [ending]: new Date() });

      expect(await cancel(id)).toMatchObject(CHANGED);
      expect((await readRow(id)).cancelledAt).toBeNull();
    },
  );

  it('TEAM-28 answers the same 404 to an invitation of another store, to none and to a bad id', async () => {
    const ofB = await inviteId(EMAIL, ownerOfB);
    const row = await readRow(ofB);
    const tasks = await readTasks();

    for (const act of [resend, cancel]) {
      const answers = [];
      for (const id of [ofB, '0197a1b2-0000-7000-8000-000000000000', 'andre']) {
        const { status, text } = await act(id);
        answers.push({ status, text });
      }
      expect(answers[0]).toMatchObject({ status: 404 });
      expect(answers).toEqual([answers[0], answers[0], answers[0]]);
    }

    expect(await readRow(ofB)).toEqual(row);
    expect(await readTasks()).toEqual(tasks);
  });

  it('TEAM-88 cancels the same way whatever account the e-mail has', async () => {
    const withoutStore = await readEmail(await api.signUp('Sem Loja'));
    const answers = [];
    for (const email of ['ninguem@example.com', withoutStore, await readEmail(ownerOfB)]) {
      const { status, text } = await cancel(await inviteId(email));
      answers.push({ status, text });
    }

    expect(answers).toEqual([1, 2, 3].map(() => ({ status: 204, text: '' })));
  });

  it('TEAM-27 does not let staff resend or cancel', async () => {
    const id = await inviteId();

    expect((await resend(id, staff)).status).toBe(403);
    expect((await cancel(id, staff)).status).toBe(403);
    expect((await readList()).totalItems).toBe(1);
  });

  it('TEAM-87 leaves alone the expired invitation of the same e-mail in another store', async () => {
    const ofB = await inviteId(EMAIL, ownerOfB);
    await api.database.query(
      'florize_migrator',
      `UPDATE invitations SET created_at = now() - interval '8 days',
         expires_at = now() - interval '1 day'`,
    );

    expect((await invite()).status).toBe(201);

    expect((await readRow(ofB)).replacedAt).toBeNull();
  });
});
