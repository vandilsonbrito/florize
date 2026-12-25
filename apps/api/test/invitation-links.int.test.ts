import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from 'pg';
import { AccountsService, hashPassword, SessionsService } from '../src/identity/index.js';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { InvitationsService } from '../src/tenants/invitations.service.js';
import { MembershipsService } from '../src/tenants/memberships.service.js';
import { StoreApi, type Person } from './store-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const DAY = 24 * 60 * 60 * 1_000;
const EMAIL = 'andre@example.com';

describe('/invitation-links/:token', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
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

  /** Invites as the owner does, and gives the token as the e-mail would. */
  async function inviteToken(
    email = EMAIL,
    { tenantId, inviter } = { tenantId: stores.a, inviter: owner },
  ): Promise<{ id: string; token: string }> {
    const { id } = await api.app.app
      .get(InvitationsService)
      .invite({ tenantId, email, invitedBy: inviter.userId });
    return { id, token: createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', id) };
  }

  const open = (token: string) => api.send('GET', `/invitation-links/${token}`);
  /** An account with the invited e-mail, in a store or in none. */
  async function createInvited(tenantId?: string): Promise<Person> {
    const person = await api.signUp(
      'André Lima',
      tenantId ? { tenantId, role: 'staff' } : undefined,
    );
    // The application may not change the e-mail of an account.
    await api.database.query('florize_migrator', 'UPDATE users SET email = $1 WHERE id = $2', [
      EMAIL,
      person.userId,
    ]);
    return person;
  }
  /** Everything that an invitation can change. */
  const readState = async () => ({
    invitations: await api.service.client.invitation.findMany({ orderBy: { createdAt: 'asc' } }),
    accounts: await api.service.client.user.findMany({ orderBy: { id: 'asc' } }),
    memberships: await api.service.client.membership.findMany({ orderBy: { userId: 'asc' } }),
    sessions: await api.service.client.session.count(),
  });

  describe('opening', () => {
    it.each([
      ['new_account', async () => {}],
      ['existing_account', async () => void (await createInvited())],
      ['other_store', async () => void (await createInvited(stores.b))],
    ])(
      'TEAM-29 returns only the first name of who invited, TEAM-37 TEAM-40 with %s',
      async (status, prepare) => {
        await prepare();
        const { token } = await inviteToken();

        const answer = await open(token);

        expect(answer.status).toBe(200);
        // Only the first name of who invited.
        expect(answer.body).toEqual({
          status,
          inviterName: 'Marina',
          storeName: 'Loja A',
          email: EMAIL,
        });
        expect(answer.text).not.toContain('Loja B');
      },
    );

    it('TEAM-29 tells of the store of the link, whoever else invited the same e-mail', async () => {
      await inviteToken();
      const ofB = await inviteToken(EMAIL, { tenantId: stores.b, inviter: ownerOfB });

      expect((await open(ofB.token)).body).toMatchObject({
        inviterName: 'Bruna',
        storeName: 'Loja B',
      });
    });

    it('TEAM-43 offers the same invitation again once the other store lets the person go', async () => {
      const person = await createInvited(stores.b);
      const { token } = await inviteToken();
      await api.changeMembership(person, 'revoked_at = now()');

      expect((await open(token)).body).toMatchObject({ status: 'existing_account' });
    });

    it('TEAM-32 answers the same 404 to every link that does not work', async () => {
      const tokens: string[] = [];
      for (const ending of ['acceptedAt', 'cancelledAt', 'replacedAt']) {
        const { id, token } = await inviteToken(`${ending}@example.com`);
        await api.service.client.invitation.update({
          where: { id },
          data: { [ending]: new Date() },
        });
        tokens.push(token);
      }
      const valid = await inviteToken();
      tokens.push(
        createLinkToken(TEST_LINK_TOKEN_SECRET, 'password_reset', valid.id),
        `${valid.token}x`,
        'nothing',
      );
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - 7 * DAY });
      tokens.push((await inviteToken('vencido@example.com')).token);
      vi.useRealTimers();

      const answers: { status: number; text: string }[] = [];
      for (const token of tokens) {
        const { status, text } = await open(token);
        answers.push({ status, text });
      }

      expect(answers[0]).toMatchObject({ status: 404 });
      expect(answers).toEqual(tokens.map(() => answers[0]));
    });

    it('TEAM-75 answers for the previous link of a resend as for any dead one', async () => {
      const first = await inviteToken();

      const { id } = await api.app.app
        .get(InvitationsService)
        .resend({ tenantId: stores.a, id: first.id }, owner.userId);

      const [previous, dead] = [await open(first.token), await open('nothing')];
      expect(previous.status).toBe(404);
      expect(previous.text).toBe(dead.text);
      const next = createLinkToken(TEST_LINK_TOKEN_SECRET, 'invitation', id);
      expect((await open(next)).status).toBe(200);
    });

    it('TEAM-68 changes nothing when opened ten times', async () => {
      const { token } = await inviteToken();
      const before = await readState();

      for (let index = 0; index < 10; index += 1) expect((await open(token)).status).toBe(200);

      expect(await readState()).toEqual(before);
    });

    it('TEAM-70 writes in the log the pattern of the route, and not the link', async () => {
      const { token } = await inviteToken();

      await open(token);
      await api.app.waitForLog(({ msg }) => msg === 'request completed');

      expect(api.app.rawLogs()).toContain('/api/v1/invitation-links/:token');
      expect(api.app.rawLogs()).not.toContain(token);
      expect(api.app.rawLogs()).not.toContain(EMAIL);
    });
  });

  const accept = (token: string, body: object = {}) =>
    api.send('POST', `/invitation-links/${token}/account`, {
      body: { name: 'André Lima', password: 'girassol amarelo', ...body },
    });
  const readInvitation = (id: string) =>
    api.service.client.invitation.findUniqueOrThrow({ where: { id } });
  const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND' } };

  /** Holds the invitation, so that the requests wait for it in the order they are sent. */
  async function inOrder<T>(id: string, requests: (() => Promise<T>)[]): Promise<T[]> {
    const holder = new Client({ connectionString: api.database.url('florize_app') });
    await holder.connect();
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM invitations WHERE id = $1 FOR UPDATE', [id]);
      const answers: Promise<T>[] = [];
      for (const send of requests) {
        answers.push(send());
        await vi.waitFor(
          async () => {
            const waiting = await api.database.query(
              'florize_app',
              'SELECT 1 FROM pg_locks WHERE NOT granted',
            );
            expect(waiting).toHaveLength(answers.length);
          },
          { timeout: 1_500, interval: 10 },
        );
      }
      await holder.query('COMMIT');
      return await Promise.all(answers);
    } finally {
      await holder.end();
    }
  }

  describe('accepting with a new account', () => {
    it('TEAM-30 TEAM-31 TEAM-36 joins as staff with a new account of the invited e-mail, whatever was sent', async () => {
      const { id, token } = await inviteToken();

      const answer = await accept(token, { email: 'intrusa@example.com' });

      expect(answer).toMatchObject({ status: 204, text: '' });
      const cookie = answer.setCookie!.split(';')[0]!;
      const me = await api.send('GET', '/me', { cookie });
      expect(me.body).toMatchObject({ store: { name: 'Loja A', role: 'staff' } });
      // The e-mail of the invitation, and not the one sent.
      const account = await api.service.client.user.findUniqueOrThrow({ where: { email: EMAIL } });
      expect(account.name).toBe('André Lima');
      expect(await api.service.client.user.count()).toBe(3);
      expect((await readInvitation(id)).acceptedAt).not.toBeNull();
    });

    it('TEAM-34 creates one account, membership and session for five acceptances at once', async () => {
      const { token } = await inviteToken();
      const before = await readState();

      const answers = await Promise.all([1, 2, 3, 4, 5].map(() => accept(token)));

      expect(answers.map(({ status }) => status).sort()).toEqual([204, 404, 404, 404, 404]);
      const after = await readState();
      expect(after.accounts).toHaveLength(before.accounts.length + 1);
      expect(after.memberships).toHaveLength(before.memberships.length + 1);
      expect(after.sessions).toBe(before.sessions + 1);
    });

    const failure = new Error('failed');
    it.each([
      [
        'the account',
        () => vi.spyOn(api.app.app.get(AccountsService), 'create').mockRejectedValue(failure),
      ],
      [
        'the membership',
        () => vi.spyOn(api.app.app.get(MembershipsService), 'join').mockRejectedValue(failure),
      ],
      [
        'the session',
        () => vi.spyOn(api.app.app.get(SessionsService), 'open').mockRejectedValue(failure),
      ],
    ])('TEAM-30 leaves nothing when %s fails', async (_step, breakStep) => {
      const { token } = await inviteToken();
      const before = await readState();
      breakStep();

      expect((await accept(token)).status).toBe(500);

      expect(await readState()).toEqual(before);
    });

    const cancel = (id: string) =>
      api.send('DELETE', `/team/invitations/${id}`, { cookie: owner.cookie });

    it('TEAM-84 keeps the acceptance that comes before the cancellation', async () => {
      const { id, token } = await inviteToken();

      const [accepted, cancelled] = await inOrder(id, [() => accept(token), () => cancel(id)]);

      expect([accepted!.status, cancelled!.status]).toEqual([204, 409]);
      expect(await readInvitation(id)).toMatchObject({ cancelledAt: null });
    });

    it('TEAM-35 TEAM-84 keeps the cancellation that comes before the acceptance', async () => {
      const { id, token } = await inviteToken();
      const accounts = await api.service.client.user.count();

      const [cancelled, accepted] = await inOrder(id, [() => cancel(id), () => accept(token)]);

      expect(cancelled!.status).toBe(204);
      expect(accepted).toMatchObject(NOT_FOUND);
      expect(await api.service.client.user.count()).toBe(accounts);
      expect(await readInvitation(id)).toMatchObject({ acceptedAt: null });
    });

    it('TEAM-35 answers 409 and keeps the invitation when the account appeared meanwhile', async () => {
      const { id, token } = await inviteToken();
      await createInvited();

      expect(await accept(token)).toMatchObject({ status: 409, body: { code: 'EMAIL_TAKEN' } });
      expect(await readInvitation(id)).toMatchObject({ acceptedAt: null });
    });

    it.each([
      [{ name: '' }],
      [{ name: '\u200B\u200B' }],
      [{ name: 'a'.repeat(81) }],
      [{ password: 'curta' }],
      [{ password: 'a'.repeat(129) }],
    ])('TEAM-33 refuses %o and keeps the invitation open', async (body) => {
      const { token } = await inviteToken();
      const before = await readState();

      expect((await accept(token, body)).status).toBe(422);

      expect(await readState()).toEqual(before);
    });

    it('TEAM-32 answers 404 to a link that does not work', async () => {
      expect(await accept('nothing')).toMatchObject(NOT_FOUND);
    });
  });

  describe('accepting with an existing account', () => {
    const PASSWORD = 'girassol amarelo';
    let passwordHash: string;
    let tests = 0;
    /** Another one in each test, so that the errors of a test do not count in the next. */
    let ip: string;

    beforeAll(async () => {
      passwordHash = await hashPassword(PASSWORD);
    });

    beforeEach(() => {
      tests += 1;
      ip = `203.0.113.${tests}`;
    });

    async function createAccount(tenantId?: string): Promise<Person> {
      const person = await createInvited(tenantId);
      await api.database.query('florize_app', 'UPDATE users SET password_hash = $1 WHERE id = $2', [
        passwordHash,
        person.userId,
      ]);
      return person;
    }
    const join = (token: string, password: string = PASSWORD, from = ip) =>
      api.send('POST', `/invitation-links/${token}/acceptance`, {
        body: { password },
        // Written by the reverse proxy in front of the api.
        headers: { 'X-Forwarded-For': from },
      });
    const readAccount = (id: string) =>
      api.service.client.user.findUniqueOrThrow({ where: { id } });
    const readMemberships = (userId: string) =>
      api.service.client.membership.findMany({ where: { userId } });
    const readOwnerList = async () =>
      (await api.send('GET', '/team/invitations', { cookie: owner.cookie })).body;

    it('TEAM-38 TEAM-46 joins as staff and signs in, keeping name and password', async () => {
      const person = await createAccount();
      const account = await readAccount(person.userId);
      const { id, token } = await inviteToken();

      const answer = await join(token);

      expect(answer).toMatchObject({ status: 204, text: '' });
      const cookie = answer.setCookie!.split(';')[0]!;
      const me = await api.send('GET', '/me', { cookie });
      expect(me.body).toMatchObject({ store: { name: 'Loja A', role: 'staff' } });
      expect((await readInvitation(id)).acceptedAt).not.toBeNull();
      expect(await readAccount(person.userId)).toEqual(account);
    });

    it.each([
      [
        'the membership',
        (failure: Error) =>
          vi.spyOn(api.app.app.get(MembershipsService), 'join').mockRejectedValue(failure),
      ],
      [
        'the session',
        (failure: Error) =>
          vi.spyOn(api.app.app.get(SessionsService), 'open').mockRejectedValue(failure),
      ],
    ])('TEAM-38 keeps the invitation open when %s fails', async (_step, breakStep) => {
      await createAccount();
      const { token } = await inviteToken();
      const before = await readState();
      breakStep(new Error('database gone'));

      expect((await join(token)).status).toBe(500);

      expect(await readState()).toEqual(before);
    });

    it('TEAM-39 answers 401 to a wrong password and keeps the invitation open', async () => {
      const person = await createAccount();
      const { id, token } = await inviteToken();

      expect(await join(token, 'senha errada qualquer')).toMatchObject({
        status: 401,
        body: { code: 'INVALID_CREDENTIALS' },
      });
      expect(await readInvitation(id)).toMatchObject({ acceptedAt: null });
      expect(await readMemberships(person.userId)).toEqual([]);
    });

    it('TEAM-39 counts the errors in the same limit as the sign in', async () => {
      await createAccount();
      const { token } = await inviteToken();
      for (let index = 0; index < 5; index += 1) await join(token, 'senha errada qualquer');

      const signIn = await api.send('POST', '/session', {
        body: { email: EMAIL, password: PASSWORD },
        headers: { 'X-Forwarded-For': ip },
      });

      expect(signIn.status).toBe(429);
      expect((await join(token)).status).toBe(429);
    });

    it('TEAM-41 TEAM-42 answers 409 to who is in another store, without checking the password', async () => {
      const person = await createAccount(stores.b);
      const { id, token } = await inviteToken();
      const list = await readOwnerList();
      const tasks = await api.service.client.outboxMessage.findMany();

      const statuses = [];
      for (let index = 0; index < 6; index += 1) {
        statuses.push((await join(token, 'senha errada qualquer')).status);
      }

      expect(statuses).toEqual([409, 409, 409, 409, 409, 409]);
      expect((await join(token)).body).toMatchObject({ code: 'ALREADY_HAS_STORE' });
      expect(await readOwnerList()).toEqual(list);
      // Nor an e-mail about the refusal.
      expect(await api.service.client.outboxMessage.findMany()).toEqual(tasks);
      expect(await readInvitation(id)).toMatchObject({ acceptedAt: null });
      expect(await readMemberships(person.userId)).toMatchObject([{ tenantId: stores.b }]);
    });

    it('TEAM-43 accepts the refused invitation once the other store lets the person go', async () => {
      const person = await createAccount(stores.b);
      const { token } = await inviteToken();
      expect((await join(token)).status).toBe(409);

      await api.changeMembership(person, 'revoked_at = now()');

      expect((await join(token)).status).toBe(204);
      const active = (await readMemberships(person.userId)).filter(({ revokedAt }) => !revokedAt);
      expect(active).toMatchObject([{ tenantId: stores.a, role: 'staff' }]);
    });

    it('TEAM-44 leaves one membership when two stores are accepted at once, 20 times', async () => {
      const person = await createAccount();
      for (let round = 0; round < 20; round += 1) {
        await api.database.query('florize_migrator', 'DELETE FROM invitations');
        await api.database.query('florize_migrator', 'DELETE FROM memberships WHERE user_id = $1', [
          person.userId,
        ]);
        const ofA = await inviteToken();
        const ofB = await inviteToken(EMAIL, { tenantId: stores.b, inviter: ownerOfB });

        // Two addresses: attempts of the same one run one at a time.
        const answers = await Promise.all([
          join(ofA.token, PASSWORD, `198.51.${round}.1`),
          join(ofB.token, PASSWORD, `198.51.${round}.2`),
        ]);

        expect(answers.map(({ status }) => status).sort(), `round ${round}`).toEqual([204, 409]);
        expect(await readMemberships(person.userId), `round ${round}`).toHaveLength(1);
        const open = await api.service.client.invitation.count({ where: { acceptedAt: null } });
        expect(open, `round ${round}`).toBe(1);
      }
    });

    it('TEAM-45 gives back the access of who was removed from the same store', async () => {
      const person = await createAccount(stores.a);
      await api.changeMembership(person, 'revoked_at = now()');
      const { token } = await inviteToken();

      expect((await join(token)).status).toBe(204);

      expect(await readMemberships(person.userId)).toMatchObject([
        { tenantId: stores.a, role: 'staff', revokedAt: null },
      ]);
    });

    it('TEAM-34 accepts once when the same invitation is sent twice together', async () => {
      await createAccount();
      const { token } = await inviteToken();

      const answers = await Promise.all([
        join(token, PASSWORD, `192.0.2.1`),
        join(token, PASSWORD, `192.0.2.2`),
      ]);

      expect(answers.map(({ status }) => status).sort()).toEqual([204, 404]);
    });

    it('TEAM-32 answers 404 to a dead link and 401 when the e-mail has no account', async () => {
      const { token } = await inviteToken();

      expect(await join('nothing')).toMatchObject(NOT_FOUND);
      expect((await join(token)).status).toBe(401);
    });
  });
});
