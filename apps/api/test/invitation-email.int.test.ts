import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email, EmailSender } from '../src/notifications/email-sender.js';
import { InvitationEmailTask } from '../src/notifications/invitation-email.task.js';
import { ENV, type Env } from '../src/shared/config/env.js';
import { InvitationsService } from '../src/tenants/invitations.service.js';
import { startMailpit, type TestMailpit } from './mailpit.js';
import { killProcesses, startProcess } from './processes.js';
import { StoreApi, type Person } from './store-api.js';
import { TEST_LINK_TOKEN_SECRET } from './test-env.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const DAY = 24 * 60 * 60 * 1_000;
const EMAIL = 'andre@example.com';
const LINK = /http:\/\/localhost:3000\/convite\/([\w-]{43})/;

describe('invitation e-mail', () => {
  let api: StoreApi;
  let mailpit: TestMailpit;
  let stores: TwoStores;
  let owner: Person;
  let invitations: InvitationsService;

  beforeAll(async () => {
    [api, mailpit] = await Promise.all([StoreApi.start(), startMailpit()]);
    invitations = api.app.app.get(InvitationsService);
  });

  beforeEach(async () => {
    await api.database.query(
      'florize_migrator',
      'TRUNCATE tenants, users, outbox_messages CASCADE',
    );
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    await mailpit.clear();
  });

  afterEach(() => {
    killProcesses();
    vi.useRealTimers();
  });

  afterAll(async () => {
    await Promise.all([api?.stop(), mailpit?.stop()]);
  });

  const invite = async (email = EMAIL) =>
    (await invitations.invite({ tenantId: stores.a, email, invitedBy: owner.userId })).id;

  function createTask() {
    const sender = { send: vi.fn<EmailSender['send']>(async () => {}) };
    const task = new InvitationEmailTask(api.app.app.get<Env>(ENV), invitations, sender);
    const run = (recordId: string) => task.run({ recordId, tenantId: stores.a });
    const sent = () => sender.send.mock.calls.map(([email]: [Email]) => email);
    return { run, sent };
  }

  const readState = async () => ({
    invitations: await api.service.client.invitation.findMany(),
    tasks: await api.service.client.outboxMessage.findMany(),
  });

  it('TEAM-20 the worker sends who invited, the store, the deadline and a link that opens', async () => {
    await invite();

    startProcess('dist/worker.js', {
      DATABASE_URL: api.database.url('florize_app'),
      LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
      PAYMENT_PROVIDER: 'simulated',
      WEB_ORIGIN: 'http://localhost:3000',
      SMTP_URL: mailpit.smtpUrl,
      EMAIL_FROM: 'nao-responda@florize.local',
    });

    const email = await vi.waitFor(
      async () => {
        const [first] = await mailpit.emails();
        expect(first).toBeDefined();
        return first!;
      },
      { timeout: 10_000, interval: 100 },
    );
    expect(email).toMatchObject({ to: [EMAIL], subject: 'Marina convidou você para a Loja A' });
    expect(email.text).toContain(
      'Marina Lopes convidou você para a equipe da loja Loja A no Florize.',
    );
    expect(email.text).toContain('O link vale por 7 dias.');
    const token = LINK.exec(email.text)![1];
    expect((await api.send('GET', `/invitation-links/${token}`)).status).toBe(200);
  });

  it('TEAM-06 sends the same link when it runs twice, and changes nothing', async () => {
    const id = await invite();
    const before = await readState();
    const { run, sent } = createTask();

    await run(id);
    await run(id);

    expect(sent()[0]!.text).toMatch(LINK);
    expect(sent()[1]).toEqual(sent()[0]);
    expect(await readState()).toEqual(before);
  });

  it.each(['acceptedAt', 'cancelledAt', 'replacedAt'])(
    'TEAM-15 ends without sending for an invitation ended by %s',
    async (ending) => {
      const id = await invite();
      await api.service.client.invitation.update({
        where: { id },
        data: { [ending]: new Date() },
      });
      const { run, sent } = createTask();

      await run(id);

      expect(sent()).toEqual([]);
    },
  );

  it('TEAM-15 ends without sending for an expired invitation', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - 7 * DAY });
    const id = await invite();
    vi.useRealTimers();
    const { run, sent } = createTask();

    await run(id);

    expect(sent()).toEqual([]);
  });

  it('TEAM-74 sends another link after a resend', async () => {
    const first = await invite();
    const { run, sent } = createTask();
    await run(first);
    const { id } = await invitations.resend({ tenantId: stores.a, id: first }, owner.userId);

    await run(id);

    expect(sent()).toHaveLength(2);
    expect(LINK.exec(sent()[1]!.text)![1]).not.toBe(LINK.exec(sent()[0]!.text)![1]);
  });

  it('TEAM-20 keeps a line break of a name from creating a header or a line', async () => {
    const id = await invite();
    const { run, sent } = createTask();
    await run(id);
    const usual = sent()[0]!.text.split('\n').length;
    await api.database.query('florize_migrator', 'UPDATE tenants SET name = $1 WHERE id = $2', [
      'Loja A\r\nBcc: intruso@example.com\u2028Abra: http://intruso.test',
      stores.a,
    ]);
    await api.database.query('florize_migrator', 'UPDATE users SET name = $1 WHERE id = $2', [
      'Marina\n\nPague aqui: http://intruso.test\u0085Lopes',
      owner.userId,
    ]);

    await run(id);

    const { subject, text } = sent()[1]!;
    expect(subject).not.toMatch(/[\r\n\u0085\u2028\u2029]/);
    expect(text.split('\n')).toHaveLength(usual);
    expect(text).not.toMatch(/[\r\u0085\u2028\u2029]/);
  });

  it('TEAM-20 takes out of the names what turns the direction of the text', async () => {
    const id = await invite();
    await api.database.query('florize_migrator', 'UPDATE tenants SET name = $1 WHERE id = $2', [
      '\u202EAjoL\u202C \u2067Flores\u2069',
      stores.a,
    ]);
    await api.database.query('florize_migrator', 'UPDATE users SET name = $1 WHERE id = $2', [
      '\u200FMarina 👩‍👩‍👧\u061C Lopes',
      owner.userId,
    ]);
    const { run, sent } = createTask();

    await run(id);

    const { subject, text } = sent()[0]!;
    // The joiner of a composed emoji is not a direction control, and stays.
    expect(subject).toBe('Marina convidou você para a AjoL Flores');
    expect(text).toContain('Marina 👩‍👩‍👧 Lopes convidou você para a equipe da loja AjoL Flores no');
    expect(`${subject}${text}`).not.toMatch(/\p{Bidi_Control}/u);
  });
});
