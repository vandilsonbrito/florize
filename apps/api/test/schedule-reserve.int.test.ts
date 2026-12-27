import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { ScheduleApi, window } from './schedule-api.js';
import { loadTestEnv } from './test-env.js';

// A Friday, three Saturdays and the Sunday after the first one.
const FRIDAY = '2027-01-01';
const SATURDAY = '2027-01-02';
const NEXT_SATURDAY = '2027-01-09';
const THIRD_SATURDAY = '2027-01-16';
const PAST_SATURDAY = '2026-12-26';
// 12h of that Saturday in São Paulo.
const NOON = new Date('2027-01-02T15:00:00.000Z');
const UNAVAILABLE = { code: 'SLOT_UNAVAILABLE' };
const FULL = { code: 'SLOT_FULL' };
const NOT_FOUND = { code: 'NOT_FOUND' };

describe('reservation of the capacity', () => {
  let schedule: ScheduleApi;
  let reservations: Reservations;

  beforeAll(async () => {
    schedule = await ScheduleApi.start();
    reservations = schedule.api.app.app.get(Reservations);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOON });
    await schedule.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await schedule?.api.stop();
  });

  /** Saves the week of store A and gives the ids of its times, in the order of their start. */
  async function saveWeek(...windows: ReturnType<typeof window>[]): Promise<string[]> {
    expect((await schedule.saveWeek(windows)).status).toBe(200);
    return (await schedule.rows()).filter((row) => row.is_active).map(({ id }) => id);
  }

  const reserve = (
    windowId: string,
    date = NEXT_SATURDAY,
    units = 1,
    tenantId = schedule.stores.a,
  ) =>
    schedule.api.service.withTenant(tenantId, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const release = (slotId: string, units: number) =>
    schedule.api.service.withTenant(schedule.stores.a, (tx) =>
      reservations.release(tx, slotId, units),
    );

  const sql = (text: string, values: unknown[] = []) =>
    schedule.api.database.queryAsSuperuser(text, values);

  /** Every record of the dates, of both stores, as the database keeps it. */
  const records = () =>
    sql(
      `SELECT id, window_id, slot_date::text, to_char(starts_at, 'HH24:MI') AS starts_at,
              to_char(ends_at, 'HH24:MI') AS ends_at, capacity_units, reserved_units, is_blocked
       FROM capacity_slots ORDER BY slot_date, starts_at`,
    );

  /** A refused reservation creates no record and changes none. */
  async function expectRefused(
    attempt: () => Promise<unknown>,
    refusal = UNAVAILABLE,
  ): Promise<void> {
    const before = await records();
    await expect(attempt()).rejects.toMatchObject(refusal);
    expect(await records()).toEqual(before);
  }

  const block = async (windowId: string) =>
    expect((await schedule.block(NEXT_SATURDAY, windowId)).status).toBe(200);

  const closeDate = async (expectedReservedUnits: number, person = schedule.owner) =>
    expect((await schedule.close(NEXT_SATURDAY, { expectedReservedUnits }, person)).status).toBe(
      204,
    );

  const setStore = (assignment: string) =>
    sql(`UPDATE tenants SET ${assignment} WHERE id = $1`, [schedule.stores.a]);

  it('AGEN-16 keeps a record of the time in the date from the first reservation on', async () => {
    const [id] = await saveWeek(window('08:00', '12:00', { capacity: 8 }));

    const slotId = await reserve(id!, NEXT_SATURDAY, 3);

    expect(await records()).toEqual([
      {
        id: slotId,
        window_id: id,
        slot_date: NEXT_SATURDAY,
        starts_at: '08:00',
        ends_at: '12:00',
        capacity_units: 8,
        reserved_units: 3,
        is_blocked: false,
      },
    ]);
    // The week changes, and the record does not.
    await saveWeek(window('08:00', '12:00', { capacity: 2 }));
    await reserve(id!, NEXT_SATURDAY, 5);
    expect(await records()).toMatchObject([{ capacity_units: 8, reserved_units: 8 }]);
  });

  it('AGEN-87 takes all the places asked for, or none', async () => {
    const [id] = await saveWeek(window());
    const slotId = await reserve(id!, NEXT_SATURDAY, 7);

    await expectRefused(() => reserve(id!, NEXT_SATURDAY, 4), FULL);

    await expect(reserve(id!, NEXT_SATURDAY, 3)).resolves.toBe(slotId);
    expect(await records()).toMatchObject([{ reserved_units: 10 }]);
  });

  it('AGEN-87 refuses a quantity that is not a whole number above zero', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, NEXT_SATURDAY, 7);
    const before = await records();

    for (const units of [-5, 0, 1.5, Number.NaN]) {
      await expect(reserve(id!, NEXT_SATURDAY, units), `${units}`).rejects.toThrow(RangeError);
    }

    expect(await records()).toEqual(before);
  });

  it('AGEN-88 refuses more places than the time has, with no record of the date yet', async () => {
    const [id] = await saveWeek(window());

    await expectRefused(() => reserve(id!, NEXT_SATURDAY, 11), FULL);
  });

  it('AGEN-97 accepts exactly 10 of 50 reservations made at once', async () => {
    const [id] = await saveWeek(window());

    for (const date of [SATURDAY, NEXT_SATURDAY, THIRD_SATURDAY]) {
      if (date === SATURDAY) vi.setSystemTime(new Date('2027-01-01T15:00:00Z'));
      const attempts = await Promise.allSettled(
        Array.from({ length: 50 }, () => reserve(id!, date)),
      );

      const accepted = attempts.filter(({ status }) => status === 'fulfilled');
      expect(accepted, date).toHaveLength(10);
      for (const attempt of attempts) {
        if (attempt.status === 'rejected') expect(attempt.reason).toMatchObject(FULL);
      }
      expect(
        await sql('SELECT reserved_units FROM capacity_slots WHERE slot_date = $1', [date]),
      ).toEqual([{ reserved_units: 10 }]);
    }
  });

  it('AGEN-36 refuses a blocked time', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!);
    await block(id!);

    await expectRefused(() => reserve(id!));
  });

  it('AGEN-42 refuses every time of a closed date, with and without a record', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(morning!);
    await closeDate(1);

    await expectRefused(() => reserve(morning!));
    await expectRefused(() => reserve(afternoon!));
    await expect(reserve(morning!, THIRD_SATURDAY)).resolves.toBeDefined();
  });

  it('AGEN-96 accepts exactly the notice before the start, and nothing less', async () => {
    const [id] = await saveWeek(window('14:00', '18:00'));
    await expect(reserve(id!, SATURDAY)).resolves.toBeDefined();

    vi.setSystemTime(new Date(NOON.getTime() + 1_000));

    await expectRefused(() => reserve(id!, SATURDAY));
  });

  it('AGEN-50 uses the notice that the owner saved last', async () => {
    const [id] = await saveWeek(window('14:00', '18:00'));
    await reserve(id!, SATURDAY);
    await schedule.saveWeek([window('14:00', '18:00')], { minLeadHours: 4 });

    await expectRefused(() => reserve(id!, SATURDAY));
    await expect(reserve(id!, NEXT_SATURDAY)).resolves.toBeDefined();
  });

  it('AGEN-99 refuses a date before today and a time that already started', async () => {
    const [id] = await saveWeek(window());

    await expectRefused(() => reserve(id!, PAST_SATURDAY));
    await expectRefused(() => reserve(id!, SATURDAY));
  });

  it('AGEN-88 refuses a date beyond the limit of days of the store', async () => {
    const [id] = await saveWeek(window());
    await setStore('max_advance_days = 7');

    await expect(reserve(id!, NEXT_SATURDAY)).resolves.toBeDefined();
    await expectRefused(() => reserve(id!, THIRD_SATURDAY));
  });

  it('AGEN-88 counts the limit of days from today where the store is', async () => {
    const [id] = await saveWeek(window());
    await setStore('max_advance_days = 6');
    // Already Sunday in UTC, and still Saturday in São Paulo.
    vi.setSystemTime(new Date('2027-01-03T02:00:00Z'));

    await expectRefused(() => reserve(id!, NEXT_SATURDAY));
  });

  it('AGEN-98 refuses a date of another weekday', async () => {
    const [id] = await saveWeek(window());
    vi.setSystemTime(new Date('2026-12-30T15:00:00Z'));

    await expectRefused(() => reserve(id!, FRIDAY));
  });

  it('AGEN-98 refuses a removed time in a date without its record', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!);
    await saveWeek();

    await expectRefused(() => reserve(id!, THIRD_SATURDAY));
    // Where the record exists, the time goes on.
    await expect(reserve(id!, NEXT_SATURDAY)).resolves.toBeDefined();
  });

  it('AGEN-20 refuses a new time that crosses the record of an old one, even a blocked one', async () => {
    const [old] = await saveWeek(window());
    await reserve(old!);
    const [first, second] = await saveWeek(window('08:00', '10:00'), window('10:00', '12:00'));
    await block(old!);

    await expectRefused(() => reserve(first!));
    await expectRefused(() => reserve(second!));
    await expect(reserve(first!, THIRD_SATURDAY)).resolves.toBeDefined();
  });

  it('AGEN-87 changes only the record of the time and of the date asked for', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(morning!);
    await reserve(afternoon!);
    await reserve(morning!, THIRD_SATURDAY);

    await reserve(morning!, NEXT_SATURDAY, 2);

    expect(await records()).toMatchObject([
      { window_id: morning, slot_date: NEXT_SATURDAY, reserved_units: 3 },
      { window_id: afternoon, slot_date: NEXT_SATURDAY, reserved_units: 1 },
      { window_id: morning, slot_date: THIRD_SATURDAY, reserved_units: 1 },
    ]);
  });

  it('AGEN-16 creates the record of the time asked for only', async () => {
    const [morning] = await saveWeek(window(), window('14:00', '18:00'));

    await reserve(morning!);

    expect(await records()).toMatchObject([{ window_id: morning }]);
  });

  it('AGEN-101 takes again only the places that were given back', async () => {
    const [id] = await saveWeek(window());
    const slotId = await reserve(id!, NEXT_SATURDAY, 10);

    await release(slotId, 3);

    expect(await records()).toMatchObject([{ reserved_units: 7 }]);
    await expectRefused(() => reserve(id!, NEXT_SATURDAY, 4), FULL);
    await expect(reserve(id!, NEXT_SATURDAY, 3)).resolves.toBe(slotId);
  });

  it('AGEN-102 refuses to give back more than what is reserved', async () => {
    const [id] = await saveWeek(window());
    const slotId = await reserve(id!, NEXT_SATURDAY, 4);
    const before = await records();

    await expect(release(slotId, 5)).rejects.toMatchObject({ code: 'RELEASE_ABOVE_RESERVED' });
    for (const units of [-3, 0, 1.5, Number.NaN]) {
      await expect(release(slotId, units), `${units}`).rejects.toThrow(RangeError);
    }

    expect(await records()).toEqual(before);
  });

  it('AGEN-90 keeps the record, apart from the week, after every place is given back', async () => {
    const [id] = await saveWeek(window());
    const slotId = await reserve(id!, NEXT_SATURDAY, 3);

    await release(slotId, 3);
    await saveWeek(window('08:00', '12:00', { capacity: 2 }));

    expect(await records()).toMatchObject([{ id: slotId, capacity_units: 10, reserved_units: 0 }]);
    await expect(reserve(id!, NEXT_SATURDAY, 8)).resolves.toBe(slotId);
  });

  it('AGEN-100 refuses the time of another store like one that does not exist', async () => {
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const [ofB] = await schedule.rows(schedule.stores.b);
    await reserve(ofB!.id, NEXT_SATURDAY, 1, schedule.stores.b);

    await expectRefused(() => reserve(ofB!.id), NOT_FOUND);
    await expectRefused(() => reserve(ofB!.id, THIRD_SATURDAY), NOT_FOUND);
  });

  it('AGEN-100 keeps the stores apart even where row-level security does not apply', async () => {
    const url = schedule.api.database.container.getConnectionUri();
    // The superuser passes every policy: only the filters of the queries are left.
    const unprotected = new DatabaseService(loadTestEnv({ DATABASE_URL: url }));
    const reserveUnprotected = (windowId: string) =>
      unprotected.withTenant(schedule.stores.a, (tx) =>
        reservations.reserve(tx, { windowId, date: NEXT_SATURDAY, units: 1 }),
      );
    try {
      const [mine] = await saveWeek(window());
      await schedule.saveWeek([window()], {}, schedule.ownerOfB);
      const [ofB] = await schedule.rows(schedule.stores.b);
      await reserve(ofB!.id, NEXT_SATURDAY, 1, schedule.stores.b);

      await expectRefused(() => reserveUnprotected(ofB!.id), NOT_FOUND);
      const [slotOfB] = (await records()) as { id: string }[];
      await expect(
        unprotected.withTenant(schedule.stores.a, (tx) => reservations.release(tx, slotOfB!.id, 1)),
      ).rejects.toMatchObject({ code: 'RELEASE_ABOVE_RESERVED' });
      expect(await records()).toMatchObject([{ reserved_units: 1 }]);
      // A caller that goes on after the refusal still leaves nothing written in the other store.
      const before = await records();
      await unprotected.withTenant(schedule.stores.a, async (tx) => {
        const attempt = { windowId: ofB!.id, date: THIRD_SATURDAY, units: 1 };
        await expect(reservations.reserve(tx, attempt)).rejects.toMatchObject(NOT_FOUND);
      });
      expect(await records()).toEqual(before);

      // The closed date of the other store does not close this one.
      await closeDate(1, schedule.ownerOfB);
      await expect(reserveUnprotected(mine!)).resolves.toBeDefined();
    } finally {
      await unprotected.onApplicationShutdown();
    }
  });

  it('CHEC-19 says unavailable, not full, for a full time that no longer sells', async () => {
    const [blocked, closed, late] = await saveWeek(
      window('08:00', '10:00', { capacity: 1 }),
      window('10:00', '12:00', { capacity: 1 }),
      window('14:00', '18:00', { capacity: 1 }),
    );
    await reserve(late!, SATURDAY);
    await expectRefused(() => reserve(late!, SATURDAY), FULL);
    // Past the notice of the store, and then beyond its limit of days.
    vi.setSystemTime(new Date(NOON.getTime() + 1_000));
    await expectRefused(() => reserve(late!, SATURDAY));
    vi.setSystemTime(NOON);
    await reserve(late!, THIRD_SATURDAY);
    await setStore('max_advance_days = 7');
    await expectRefused(() => reserve(late!, THIRD_SATURDAY));

    await reserve(blocked!);
    await expectRefused(() => reserve(blocked!), FULL);
    await block(blocked!);
    await expectRefused(() => reserve(blocked!));

    await reserve(closed!);
    await expectRefused(() => reserve(closed!), FULL);
    await closeDate(2);
    await expectRefused(() => reserve(closed!));
  });

  it('CHEC-20 says unavailable for a time that crosses the record of an old one', async () => {
    const [old] = await saveWeek(window('08:00', '12:00', { capacity: 1 }));
    await reserve(old!);
    const [crossing] = await saveWeek(window('10:00', '14:00'));

    await expectRefused(() => reserve(crossing!));
  });

  it('CHEC-76 says unavailable for a date of another weekday', async () => {
    const [id] = await saveWeek(window());
    vi.setSystemTime(new Date('2026-12-30T15:00:00Z'));

    await expectRefused(() => reserve(id!, FRIDAY, 11));
  });

  it('CHEC-92 sells a removed time by the places of its record of the date', async () => {
    const [id] = await saveWeek(window('08:00', '12:00', { capacity: 3 }));
    await reserve(id!);
    await saveWeek();

    await reserve(id!, NEXT_SATURDAY, 2);

    await expectRefused(() => reserve(id!), FULL);
    expect(await records()).toMatchObject([{ reserved_units: 3, capacity_units: 3 }]);
  });

  it('CHEC-93 sells a time of the week in a date where another one has a record', async () => {
    const [morning, afternoon] = await saveWeek(
      window('08:00', '12:00'),
      window('12:00', '18:00', { capacity: 2 }),
    );
    await reserve(morning!);

    await reserve(afternoon!, NEXT_SATURDAY, 2);

    await expectRefused(() => reserve(afternoon!), FULL);
  });

  it('RN-01 answers a time that does not exist as not found', async () => {
    await expectRefused(() => reserve('01999999-9999-7999-8999-999999999999'), NOT_FOUND);
  });
});
