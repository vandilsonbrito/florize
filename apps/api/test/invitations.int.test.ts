import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionsService } from '../src/identity/index.js';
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
});
