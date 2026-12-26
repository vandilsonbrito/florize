import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const PHONE = '41900000210';
const ADDRESS = 'Rua das Camélias, 210';

describe('columns of the store settings', () => {
  let database: TestDatabase;
  let sequence = 0;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
  });

  afterAll(async () => {
    await database?.stop();
  });

  async function createStore(row: Record<string, unknown> = {}): Promise<string> {
    const data = { name: 'Casa Jacinta', slug: `loja-${++sequence}`, ...row };
    const columns = Object.keys(data);
    const [created] = await database.query<{ id: string }>(
      'florize_app',
      `INSERT INTO tenants (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})
       RETURNING id`,
      Object.values(data),
    );
    return created!.id;
  }

  const update = (id: string, assignment: string) =>
    database.query('florize_app', `UPDATE tenants SET ${assignment} WHERE id = $1 RETURNING id`, [
      id,
    ]);

  const published = (row = {}) =>
    createStore({ is_published: true, phone: PHONE, pickup_address: ADDRESS, ...row });

  it.each([
    ['CONF-40', 'phone', ['4130000210', PHONE]],
    ['CONF-41', 'pickup_address', ['a', 'ã'.repeat(200)]],
    ['CONF-20', 'max_advance_days', [1, 365]],
  ])('%s the database accepts %s at its limits', async (_id, column, values) => {
    for (const value of values) {
      await expect(createStore({ [column]: value }), String(value)).resolves.toBeDefined();
    }
  });

  it.each([
    [
      'CONF-40',
      'tenants_phone_ck',
      'phone',
      ['', '1'.repeat(9), '1'.repeat(12), '41 90000-0210', '4190000021a', `${PHONE}\n`],
    ],
    ['CONF-41', 'tenants_pickup_address_ck', 'pickup_address', ['', 'a'.repeat(201)]],
    ['CONF-20', 'tenants_max_advance_days_ck', 'max_advance_days', [0, 366]],
  ])('%s the database refuses the values outside %s', async (_id, constraint, column, values) => {
    for (const value of values) {
      await expect(createStore({ [column]: value }), String(value)).rejects.toMatchObject({
        code: CHECK_VIOLATION,
        constraint,
      });
    }
  });

  it('CONF-51 the database refuses a published store outside the rule', async () => {
    const refusal = { code: CHECK_VIOLATION, constraint: 'tenants_published_ck' };

    await expect(published({ phone: null })).rejects.toMatchObject(refusal);
    await expect(published({ phone: null, is_pickup_enabled: false })).rejects.toMatchObject(
      refusal,
    );
    await expect(published({ pickup_address: null })).rejects.toMatchObject(refusal);

    // The same when the change comes to a store that is already there.
    const id = await published();
    await expect(update(id, 'phone = NULL')).rejects.toMatchObject(refusal);
    await expect(update(id, 'pickup_address = NULL')).rejects.toMatchObject(refusal);
  });

  it('CONF-51 the database accepts a published store without an address when pickup is off', async () => {
    await expect(
      published({ is_pickup_enabled: false, pickup_address: null }),
    ).resolves.toBeDefined();
  });

  it('CONF-03 the application may change the columns of the settings and the publication', async () => {
    const id = await createStore();

    for (const assignment of [
      `name = 'Jardim'`,
      `slug = 'jardim'`,
      `phone = '${PHONE}'`,
      `pickup_address = '${ADDRESS}'`,
      `timezone = 'America/Manaus'`,
      'max_advance_days = 10',
      'is_published = true',
      'min_lead_hours = 4',
      'is_pickup_enabled = false',
    ]) {
      expect(await update(id, assignment), assignment).toHaveLength(1);
    }
  });

  it.each(['id = uuidv7()', 'created_at = now()'])(
    'CONF-10 the application may not change: %s',
    async (assignment) => {
      const id = await createStore();

      await expect(update(id, assignment)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
    },
  );
});
