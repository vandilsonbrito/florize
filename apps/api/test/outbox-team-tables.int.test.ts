import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const INVALID_TEXT = '22P02';
const NOW = new Date('2027-05-07T12:00:00Z');
const LATER = new Date('2027-05-14T12:00:00Z');

describe('tables of the outbox, the invitations and the password links', () => {
  let database: TestDatabase;
  let tenantId: string;
  let userId: string;
  let sequence = 0;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    tenantId = await insert('tenants', { name: 'Casa Jacinta', slug: 'casa-jacinta' });
    userId = await createUser();
  });

  afterAll(async () => {
    await database?.stop();
  });

  async function insert(table: string, row: Record<string, unknown>): Promise<string> {
    const columns = Object.keys(row);
    const [created] = await database.query<{ id: string }>(
      'florize_app',
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})
       RETURNING *`,
      Object.values(row),
    );
    return created!.id;
  }

  const createUser = () =>
    insert('users', {
      name: 'Marina Lopes',
      email: `marina-${++sequence}@example.com`,
      password_hash: 'hash',
    });

  const createTask = (row = {}) =>
    insert('outbox_messages', {
      type: 'invitation.email',
      record_id: randomUUID(),
      correlation_id: 'request-1',
      available_at: NOW,
      ...row,
    });

  const createInvitation = (row = {}) =>
    insert('invitations', {
      id: randomUUID(),
      tenant_id: tenantId,
      email: `andre-${++sequence}@example.com`,
      invited_by: userId,
      token_hash: Buffer.alloc(32, ++sequence),
      created_at: NOW,
      expires_at: LATER,
      ...row,
    });

  const createResetLink = async (row = {}) =>
    insert('password_reset_tokens', {
      id: randomUUID(),
      user_id: await createUser(),
      token_hash: Buffer.alloc(32, ++sequence),
      created_at: NOW,
      expires_at: LATER,
      ...row,
    });

  const EMAIL_OF_254 = `${'a'.repeat(242)}@example.com`;

  it.each([
    ['TEAM-10', 'outbox_messages_type_ck', createTask, 'type', ['a.b', 'password_reset.email']],
    [
      'TEAM-12',
      'outbox_messages_correlation_id_ck',
      createTask,
      'correlation_id',
      ['a', 'A-9'.padEnd(64, 'z')],
    ],
    ['TEAM-22', 'invitations_email_ck', createInvitation, 'email', [EMAIL_OF_254]],
    ['TEAM-23', 'invitations_token_hash_ck', createInvitation, 'token_hash', [Buffer.alloc(32)]],
    [
      'TEAM-19',
      'invitations_expiry_ck',
      createInvitation,
      'expires_at',
      [new Date(NOW.getTime() + 1)],
    ],
    [
      'TEAM-58',
      'password_reset_tokens_token_hash_ck',
      createResetLink,
      'token_hash',
      [Buffer.alloc(32, 255)],
    ],
  ])(
    '%s accepts the values at the limit of %s',
    async (_id, _constraint, create, column, values) => {
      for (const value of values) {
        await expect(create({ [column]: value }), String(value)).resolves.toBeDefined();
      }
    },
  );

  it.each([
    [
      'TEAM-10',
      'outbox_messages_type_ck',
      createTask,
      'type',
      ['', 'invitation', 'a.b.c', 'A.email', 'ana@example.com', 'invitation.email\n'],
    ],
    [
      'TEAM-12',
      'outbox_messages_correlation_id_ck',
      createTask,
      'correlation_id',
      ['', 'a'.repeat(65), 'a b', 'ana@example.com'],
    ],
    [
      'TEAM-22',
      'invitations_email_ck',
      createInvitation,
      'email',
      [`a${EMAIL_OF_254}`, 'Andre@example.com', ' andre@example.com'],
    ],
    [
      'TEAM-23',
      'invitations_token_hash_ck',
      createInvitation,
      'token_hash',
      [Buffer.alloc(31), Buffer.alloc(33)],
    ],
    ['TEAM-19', 'invitations_expiry_ck', createInvitation, 'expires_at', [NOW]],
    [
      'TEAM-58',
      'password_reset_tokens_token_hash_ck',
      createResetLink,
      'token_hash',
      [Buffer.alloc(31), Buffer.alloc(33)],
    ],
  ])('%s refuses the values outside %s', async (_id, constraint, create, column, values) => {
    for (const value of values) {
      await expect(create({ [column]: value }), String(value)).rejects.toMatchObject({
        code: CHECK_VIOLATION,
        constraint,
      });
    }
  });

  it('TEAM-10 has no room for an e-mail or a token in the record of a task', async () => {
    for (const record_id of ['ana@example.com', 'a'.repeat(43)]) {
      await expect(createTask({ record_id }), record_id).rejects.toMatchObject({
        code: INVALID_TEXT,
      });
    }
  });

  it('TEAM-08 refuses a task that is both completed and given up', async () => {
    await expect(createTask({ processed_at: NOW, dead_at: NOW })).rejects.toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'outbox_messages_one_end_ck',
    });
    await createTask({ processed_at: NOW });
    await createTask({ dead_at: NOW });
  });

  it.each([
    ['accepted_at', 'cancelled_at'],
    ['accepted_at', 'replaced_at'],
    ['cancelled_at', 'replaced_at'],
  ])('TEAM-84 refuses an invitation with both %s and %s', async (first, second) => {
    await expect(createInvitation({ [first]: NOW, [second]: NOW })).rejects.toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'invitations_one_end_ck',
    });
  });

  it('TEAM-79 keeps one open invitation for each e-mail in a store', async () => {
    const email = 'bia@example.com';
    const id = await createInvitation({ email });

    await expect(createInvitation({ email })).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
      constraint: 'invitations_one_open_idx',
    });
    const otherStore = await insert('tenants', { name: 'Jardim', slug: 'jardim' });
    await createInvitation({ email, tenant_id: otherStore });

    for (const end of ['accepted_at', 'cancelled_at', 'replaced_at']) {
      await database.query(
        'florize_app',
        `UPDATE invitations SET ${end} = now()
         WHERE tenant_id = $1 AND email = $2
           AND num_nonnulls(accepted_at, cancelled_at, replaced_at) = 0`,
        [tenantId, email],
      );
      await expect(createInvitation({ email }), end).resolves.toBeDefined();
    }
    expect(id).toBeDefined();
  });

  it('TEAM-60 keeps one password link for each account', async () => {
    const user_id = await createUser();
    await createResetLink({ user_id });

    await expect(createResetLink({ user_id })).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
      constraint: 'password_reset_tokens_user_id_key',
    });
  });

  it.each([
    'DELETE FROM outbox_messages',
    `UPDATE outbox_messages SET record_id = gen_random_uuid()`,
    `UPDATE outbox_messages SET type = 'a.b'`,
    'DELETE FROM invitations',
    `UPDATE invitations SET email = 'x@example.com'`,
    'UPDATE invitations SET expires_at = now()',
    `UPDATE users SET name = 'x'`,
    `UPDATE memberships SET role = 'owner'`,
  ])('TEAM-23 does not let the application run: %s', async (sql) => {
    await expect(database.query('florize_app', sql)).rejects.toMatchObject({
      code: INSUFFICIENT_PRIVILEGE,
    });
  });

  it('TEAM-23 lets the application update only the columns that change', async () => {
    const columns = await database.query(
      'florize_migrator',
      `SELECT table_name || '.' || column_name AS name FROM information_schema.column_privileges
       WHERE grantee = 'florize_app' AND privilege_type = 'UPDATE'
         AND table_name IN ('outbox_messages', 'invitations', 'memberships')
       ORDER BY 1`,
    );

    expect(columns.map(({ name }) => name)).toEqual([
      'invitations.accepted_at',
      'invitations.cancelled_at',
      'invitations.replaced_at',
      'memberships.revoked_at',
      'outbox_messages.attempts',
      'outbox_messages.available_at',
      'outbox_messages.dead_at',
      'outbox_messages.locked_until',
      'outbox_messages.processed_at',
    ]);
  });

  it('TEAM-05 lets the application move a task, close an invitation and use a password link', async () => {
    const taskId = await createTask();
    const invitationId = await createInvitation();
    const linkId = await createResetLink();
    await insert('memberships', { tenant_id: tenantId, user_id: userId, role: 'staff' });

    for (const [sql, value] of [
      [
        `UPDATE outbox_messages SET attempts = 1, available_at = now(), locked_until = now(),
           processed_at = now(), dead_at = NULL WHERE id = $1 RETURNING 1`,
        taskId,
      ],
      ['UPDATE invitations SET accepted_at = now() WHERE id = $1 RETURNING 1', invitationId],
      ['UPDATE memberships SET revoked_at = now() WHERE user_id = $1 RETURNING 1', userId],
      ['UPDATE password_reset_tokens SET expires_at = now() WHERE id = $1 RETURNING 1', linkId],
      ['DELETE FROM password_reset_tokens WHERE id = $1 RETURNING 1', linkId],
    ] as const) {
      expect(await database.query('florize_app', sql, [value]), sql).toHaveLength(1);
    }
  });
});
