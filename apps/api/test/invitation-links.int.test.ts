import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLinkToken } from '../src/shared/links/link-token.js';
import { InvitationsService } from '../src/tenants/invitations.service.js';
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
      'TEAM-29 TEAM-37 TEAM-40 answers %s without telling the other store',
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
});
