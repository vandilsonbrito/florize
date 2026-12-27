import { randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { checkSchemaDrift, migrate, withMigrationsBefore } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { createTwoStores, expectIsolated, type TwoStores } from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const EXCLUSION_VIOLATION = '23P01';
// A Saturday and the one after it.
const DATE = '2027-01-02';
const NEXT_DATE = '2027-01-09';

describe('tables of the schedule', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
    stores = await createTwoStores(service);
  });

  beforeEach(async () => {
    await database.query(
      'florize_migrator',
      'TRUNCATE capacity_slots, schedule_windows, schedule_closures CASCADE',
    );
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  /** Runs one statement as the application, inside the store. */
  async function asStore<Row extends QueryResultRow>(
    tenantId: string,
    sql: string,
    values: unknown[] = [],
  ): Promise<Row[]> {
    const client = new Client({ connectionString: database.url('florize_app') });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
      const { rows } = await client.query<Row>(sql, values);
      await client.query('COMMIT');
      return rows;
    } finally {
      await client.end();
    }
  }

  async function insert(tenantId: string, table: string, row: Record<string, unknown>) {
    const columns = Object.keys(row);
    await asStore(
      tenantId,
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
      Object.values(row),
    );
  }

  async function createWindow(row = {}, tenantId = stores.a): Promise<string> {
    const id = randomUUID();
    await insert(tenantId, 'schedule_windows', {
      tenant_id: tenantId,
      id,
      weekday: 6,
      starts_at: '08:00',
      ends_at: '12:00',
      capacity_units: 10,
      ...row,
    });
    return id;
  }

  async function createSlot(row: object, tenantId = stores.a): Promise<void> {
    await insert(tenantId, 'capacity_slots', {
      tenant_id: tenantId,
      slot_date: DATE,
      starts_at: '08:00',
      ends_at: '12:00',
      capacity_units: 10,
      ...row,
    });
  }

  const createClosure = (row = {}, tenantId = stores.a) =>
    insert(tenantId, 'schedule_closures', { tenant_id: tenantId, closed_date: DATE, ...row });

  const refusal = (code: string, constraint: string) => ({ code, constraint });

  it('AGEN-09 refuses two times of one weekday that overlap', async () => {
    await createWindow();

    for (const [starts_at, ends_at] of [
      ['11:59', '13:00'],
      ['07:00', '08:01'],
      ['09:00', '10:00'],
    ]) {
      await expect(createWindow({ starts_at, ends_at }), starts_at).rejects.toMatchObject(
        refusal(EXCLUSION_VIOLATION, 'schedule_windows_no_overlap'),
      );
    }
  });

  it('AGEN-09 accepts times that touch, of another weekday, of another store or turned off', async () => {
    await createWindow();

    await createWindow({ starts_at: '12:00', ends_at: '14:00' });
    await createWindow({ weekday: 5, starts_at: '09:00' });
    await createWindow({ starts_at: '09:00' }, stores.b);
    await createWindow({ starts_at: '09:00', is_active: false });
  });

  it('AGEN-95 keeps one time for each weekday, start and end', async () => {
    await createWindow({ is_active: false });

    await expect(createWindow()).rejects.toMatchObject(
      refusal(UNIQUE_VIOLATION, 'schedule_windows_time_key'),
    );
  });

  it('AGEN-12 refuses an end at the start, before it or at midnight', async () => {
    for (const ends_at of ['08:00', '07:59', '00:00']) {
      await expect(createWindow({ ends_at }), ends_at).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'schedule_windows_time_ck'),
      );
    }
    await createWindow({ starts_at: '08:30', ends_at: '10:15' });
  });

  it('AGEN-13 accepts from 1 to 99 places in the week, and no other number', async () => {
    await createWindow({ capacity_units: 1, weekday: 0 });
    await createWindow({ capacity_units: 99, weekday: 1 });

    for (const capacity_units of [0, 100]) {
      await expect(createWindow({ capacity_units })).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'schedule_windows_capacity_ck'),
      );
    }
    await expect(createWindow({ weekday: 7 })).rejects.toMatchObject(
      refusal(CHECK_VIOLATION, 'schedule_windows_weekday_ck'),
    );
  });

  it('AGEN-30 keeps the reserved places between zero and the capacity of the date', async () => {
    const window_id = await createWindow();
    await createSlot({ window_id, reserved_units: 10 });

    for (const reserved_units of [-1, 11]) {
      await expect(
        createSlot({ window_id, slot_date: NEXT_DATE, reserved_units }),
      ).rejects.toMatchObject(refusal(CHECK_VIOLATION, 'capacity_slots_reserved_ck'));
    }
    for (const capacity_units of [0, 100]) {
      await expect(
        createSlot({ window_id, slot_date: NEXT_DATE, capacity_units }),
      ).rejects.toMatchObject(refusal(CHECK_VIOLATION, 'capacity_slots_capacity_ck'));
    }
    await expect(
      createSlot({ window_id, slot_date: NEXT_DATE, ends_at: '08:00' }),
    ).rejects.toMatchObject(refusal(CHECK_VIOLATION, 'capacity_slots_time_ck'));
  });

  it('AGEN-20 keeps one record of a time in a date, and none that crosses another', async () => {
    const window_id = await createWindow();
    const later = await createWindow({ starts_at: '12:00', ends_at: '14:00' });
    await createSlot({ window_id });

    await expect(
      createSlot({ window_id, starts_at: '14:00', ends_at: '15:00' }),
    ).rejects.toMatchObject(refusal(UNIQUE_VIOLATION, 'capacity_slots_window_date_key'));
    await expect(
      createSlot({ window_id: later, starts_at: '11:00', ends_at: '14:00' }),
    ).rejects.toMatchObject(refusal(EXCLUSION_VIOLATION, 'capacity_slots_no_overlap'));

    await createSlot({ window_id: later, starts_at: '12:00', ends_at: '14:00' });
    await createSlot({ window_id, slot_date: NEXT_DATE });
  });

  it('AGEN-80 keeps a reason of up to 100 characters, and one closure for each date', async () => {
    await createClosure({ reason: 'ã'.repeat(100) });
    await createClosure({ closed_date: NEXT_DATE, reason: null });

    for (const reason of ['', 'a'.repeat(101)]) {
      await expect(createClosure({ closed_date: '2027-01-16', reason })).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'schedule_closures_reason_ck'),
      );
    }
    await expect(createClosure()).rejects.toMatchObject(
      refusal(UNIQUE_VIOLATION, 'schedule_closures_pkey'),
    );
  });

  it('AGEN-52 lets the application change the lead time to 2, 4 or 24 hours only', async () => {
    const change = (hours: number) =>
      database.query('florize_app', 'UPDATE tenants SET min_lead_hours = $1 WHERE id = $2', [
        hours,
        stores.a,
      ]);

    for (const hours of [4, 24, 2]) await change(hours);
    for (const hours of [0, 1, 3, 23, 25, 48]) {
      await expect(change(hours), String(hours)).rejects.toMatchObject(
        refusal(CHECK_VIOLATION, 'tenants_min_lead_hours_ck'),
      );
    }
  });

  it('AGEN-57 separates the times of two stores', async () => {
    let weekday = 0;
    await expectIsolated(service, stores, 'schedule_windows', ({ client, tenantId }) =>
      client.scheduleWindow.create({
        data: {
          tenantId,
          weekday: weekday++,
          startsAt: new Date('1970-01-01T08:00:00Z'),
          endsAt: new Date('1970-01-01T12:00:00Z'),
          capacityUnits: 10,
        },
      }),
    );
  });

  it('AGEN-57 separates the records of the dates of two stores', async () => {
    const windows = {
      [stores.a]: await createWindow({}, stores.a),
      [stores.b]: await createWindow({}, stores.b),
    };

    await expectIsolated(service, stores, 'capacity_slots', ({ client, tenantId }) =>
      client.capacitySlot.create({
        data: {
          tenantId,
          windowId: windows[tenantId]!,
          slotDate: new Date(DATE),
          startsAt: new Date('1970-01-01T08:00:00Z'),
          endsAt: new Date('1970-01-01T12:00:00Z'),
          capacityUnits: 10,
        },
      }),
    );
  });

  it('AGEN-57 separates the closed dates of two stores', async () => {
    await expectIsolated(service, stores, 'schedule_closures', ({ client, tenantId }) =>
      client.scheduleClosure.create({ data: { tenantId, closedDate: new Date(DATE) } }),
    );
  });

  it('AGEN-57 refuses a record that points to the time of another store', async () => {
    const window_id = await createWindow({}, stores.b);

    await expect(createSlot({ window_id })).rejects.toMatchObject({ code: FOREIGN_KEY_VIOLATION });
  });

  it.each([
    'DELETE FROM schedule_windows',
    'UPDATE schedule_windows SET weekday = 1',
    `UPDATE schedule_windows SET starts_at = '09:00'`,
    'DELETE FROM capacity_slots',
    `UPDATE capacity_slots SET slot_date = '2027-01-09'`,
    'UPDATE schedule_closures SET reason = NULL',
  ])('AGEN-17 does not let the application run: %s', async (sql) => {
    await expect(asStore(stores.a, sql)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });

  it('matches the Prisma schema', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toBeDefined();
  });
});

describe('migration of the schedule', () => {
  it('AGEN-52 runs on a database that already has stores and products', async () => {
    const database = await startPostgres();
    const before = await withMigrationsBefore('20261228000000_schedule');
    try {
      const url = database.url('florize_migrator');
      await migrate(url, before.configPath);
      await database.queryAsSuperuser(
        `WITH store AS (INSERT INTO tenants (name, slug) VALUES ('Loja', 'loja') RETURNING id)
         INSERT INTO products (tenant_id, id, name, search_name, price_cents, is_available)
         SELECT id, uuidv7(), 'Buquê', 'buque', 18900, true FROM store`,
      );

      await migrate(url);

      expect(
        await database.queryAsSuperuser(
          `SELECT min_lead_hours, to_regclass('schedule_windows') IS NOT NULL AS created
           FROM tenants`,
        ),
      ).toEqual([{ min_lead_hours: 2, created: true }]);
    } finally {
      await before.remove();
      await database.stop();
    }
  });
});
