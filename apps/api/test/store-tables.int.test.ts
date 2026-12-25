import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkSchemaDrift, migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';

describe('tables of stores and accounts', () => {
  let database: TestDatabase;
  let sequence = 0;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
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
    return created?.id ?? '';
  }

  const createStore = (row = {}) =>
    insert('tenants', { name: 'Casa das Flores', slug: `loja-${++sequence}`, ...row });

  const createUser = (row = {}) =>
    insert('users', {
      name: 'Marina Lopes',
      email: `marina-${++sequence}@example.com`,
      password_hash: 'hash',
      ...row,
    });

  const createMembership = async (row = {}) =>
    insert('memberships', {
      tenant_id: await createStore(),
      user_id: await createUser(),
      role: 'owner',
      ...row,
    });

  const createSession = async (row = {}) =>
    insert('sessions', {
      user_id: await createUser(),
      token_hash: Buffer.alloc(32, ++sequence),
      created_at: new Date(),
      last_used_at: new Date(),
      expires_at: new Date(),
      ...row,
    });

  it('AUTH-04 gives a new store its initial values', async () => {
    const id = await createStore();

    const stores = await database.query(
      'florize_app',
      `SELECT timezone, min_lead_hours, max_advance_days, is_pickup_enabled, is_published, phone
       FROM tenants WHERE id = $1`,
      [id],
    );
    expect(stores).toEqual([
      {
        timezone: 'America/Sao_Paulo',
        min_lead_hours: 2,
        max_advance_days: 30,
        is_pickup_enabled: true,
        is_published: false,
        phone: null,
      },
    ]);
  });

  const EMAIL_OF_254 = `${'a'.repeat(242)}@example.com`;

  it.each([
    ['AUTH-60', 'tenants_name_ck', createStore, 'name', ['F', 'ã'.repeat(80)]],
    ['AUTH-61', 'tenants_slug_ck', createStore, 'slug', ['a-1', 'a'.repeat(50)]],
    ['AUTH-60', 'users_name_ck', createUser, 'name', ['M', 'ã'.repeat(80)]],
    ['AUTH-60', 'users_email_ck', createUser, 'email', [EMAIL_OF_254]],
    ['AUTH-03', 'memberships_role_ck', createMembership, 'role', ['owner', 'staff']],
    ['AUTH-24', 'sessions_token_hash_ck', createSession, 'token_hash', [Buffer.alloc(32, 255)]],
  ])(
    '%s accepts the values at the limit of %s',
    async (_id, _constraint, create, column, values) => {
      for (const value of values) {
        await expect(create({ [column]: value }), String(value)).resolves.toBeDefined();
      }
    },
  );

  it.each([
    ['AUTH-60', 'tenants_name_ck', createStore, 'name', ['', 'a'.repeat(81)]],
    [
      'AUTH-61',
      'tenants_slug_ck',
      createStore,
      'slug',
      ['ab', 'a'.repeat(51), 'Loja', 'lojá', 'loja_1', 'loja 1', 'loja\n'],
    ],
    ['AUTH-60', 'users_name_ck', createUser, 'name', ['', 'a'.repeat(81)]],
    [
      'AUTH-08',
      'users_email_ck',
      createUser,
      'email',
      [`a${EMAIL_OF_254}`, 'Marina@example.com', ' marina@example.com', 'marina@example.com '],
    ],
    ['AUTH-03', 'memberships_role_ck', createMembership, 'role', ['admin', 'Owner', '']],
    [
      'AUTH-24',
      'sessions_token_hash_ck',
      createSession,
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

  it.each([
    ['AUTH-09', 'tenants_slug_key', createStore, { slug: 'casa-das-flores' }],
    ['AUTH-62', 'users_email_key', createUser, { email: 'ana@example.com' }],
    ['AUTH-24', 'sessions_token_hash_key', createSession, { token_hash: Buffer.alloc(32, 254) }],
  ])('%s refuses a repeated value: %s', async (_id, constraint, create, row) => {
    await create(row);

    await expect(create(row)).rejects.toMatchObject({ code: UNIQUE_VIOLATION, constraint });
  });

  it('AUTH-71 refuses a second active membership, and accepts it after the first is revoked', async () => {
    const user_id = await createUser();
    await createMembership({ user_id });

    await expect(createMembership({ user_id, role: 'staff' })).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
      constraint: 'memberships_one_active_idx',
    });

    await database.query(
      'florize_migrator',
      'UPDATE memberships SET revoked_at = now() WHERE user_id = $1',
      [user_id],
    );
    await createMembership({ user_id, role: 'staff' });
  });

  it.each([
    'DELETE FROM tenants',
    'UPDATE tenants SET id = uuidv7()',
    'UPDATE tenants SET min_lead_hours = 0',
    'DELETE FROM users',
    `UPDATE users SET name = 'x'`,
    `UPDATE users SET email = 'x'`,
    'DELETE FROM memberships',
    `UPDATE memberships SET role = 'owner'`,
    'UPDATE sessions SET expires_at = now()',
  ])('does not let the application run: %s', async (sql) => {
    await expect(database.query('florize_app', sql)).rejects.toMatchObject({
      code: INSUFFICIENT_PRIVILEGE,
    });
  });

  it('lets the application change a password, lock an account, and use and end a session', async () => {
    const user_id = await createUser();
    const id = await createSession({ user_id });

    for (const [sql, value] of [
      [`UPDATE users SET password_hash = 'new' WHERE id = $1 RETURNING 1`, user_id],
      ['SELECT 1 FROM users WHERE id = $1 FOR SHARE', user_id],
      ['UPDATE sessions SET last_used_at = now() WHERE id = $1 RETURNING 1', id],
      ['DELETE FROM sessions WHERE id = $1 RETURNING 1', id],
    ] as const) {
      expect(await database.query('florize_app', sql, [value]), sql).toHaveLength(1);
    }
  });

  it('describes in the Prisma schema the same tables that the migrations create', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toContain(
      'No difference detected',
    );
  });
});
