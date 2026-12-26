import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { ScheduleApi, window } from './schedule-api.js';

// Three Saturdays and the Sunday after the first one. The clock is at 12h of the first.
const TODAY = '2027-01-02';
const SUNDAY = '2027-01-03';
const SECOND = '2027-01-09';
const THIRD = '2027-01-16';
const PAST = '2026-12-26';
const NOON = new Date('2027-01-02T15:00:00.000Z');
const UNKNOWN_ID = '01999999-9999-7999-8999-999999999999';

interface Day {
  date: string;
  isPast: boolean;
  closure: { reason: string | null } | null;
  windows: {
    id: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    reserved: number;
    isBlocked: boolean;
    followsWeek: boolean;
  }[];
}

describe('a date of the schedule', () => {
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
    return ids();
  }

  const ids = async (tenantId = schedule.stores.a) =>
    (await schedule.rows(tenantId)).filter((row) => row.is_active).map(({ id }) => id);

  async function day(date: string, person = schedule.owner): Promise<Day> {
    const answer = await schedule.readDay(date, person);
    expect(answer.status).toBe(200);
    return answer.body as Day;
  }

  const reserve = (windowId: string, date: string, units = 1, tenantId = schedule.stores.a) =>
    schedule.api.service.withTenant(tenantId, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const sql = (text: string, values: unknown[] = []) =>
    schedule.api.database.queryAsSuperuser(text, values);

  const records = () => sql('SELECT * FROM capacity_slots ORDER BY slot_date, starts_at');

  it('AGEN-08 shows the times of the week, with their places free, in a date without records', async () => {
    const [morning, afternoon] = await saveWeek(window('14:00', '18:00'), window());

    expect(await day(SECOND)).toEqual({
      date: SECOND,
      isPast: false,
      closure: null,
      windows: [
        {
          id: morning,
          startsAt: '08:00',
          endsAt: '12:00',
          capacity: 10,
          reserved: 0,
          isBlocked: false,
          followsWeek: true,
        },
        {
          id: afternoon,
          startsAt: '14:00',
          endsAt: '18:00',
          capacity: 10,
          reserved: 0,
          isBlocked: false,
          followsWeek: true,
        },
      ],
    });
    expect(await records()).toEqual([]);
  });

  it('AGEN-28 shows no time in a weekday without times', async () => {
    await saveWeek(window());

    expect(await day(SUNDAY)).toMatchObject({ windows: [] });
  });

  it('AGEN-27 shows the records of the date, with what is reserved and blocked, in order', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(afternoon!, SECOND, 7);
    await sql('UPDATE capacity_slots SET is_blocked = true');
    await saveWeek(window('08:00', '12:00', { capacity: 3 }));

    expect((await day(SECOND)).windows).toMatchObject([
      { id: morning, capacity: 3, reserved: 0, isBlocked: false, followsWeek: true },
      { id: afternoon, capacity: 10, reserved: 7, isBlocked: true, followsWeek: false },
    ]);
  });

  it('AGEN-20 leaves a new time out of a date where the record of an old one crosses it', async () => {
    const [old] = await saveWeek(window());
    await reserve(old!, SECOND);
    const [first] = await saveWeek(window('08:00', '10:00'), window('10:00', '12:00'));

    expect((await day(SECOND)).windows).toMatchObject([{ id: old, followsWeek: false }]);
    expect((await day(THIRD)).windows).toHaveLength(2);

    const before = await records();
    expect(await schedule.adjust(SECOND, first!, { capacity: 5 })).toMatchObject({
      status: 404,
      body: { code: 'NOT_FOUND' },
    });
    expect(await records()).toEqual(before);
  });

  it('AGEN-77 AGEN-60 tells that a date ended by the calendar of the store', async () => {
    await saveWeek(window());
    // Already the 3rd in UTC, and still the 2nd in São Paulo.
    vi.setSystemTime(new Date('2027-01-03T02:00:00Z'));

    expect(await day(PAST)).toMatchObject({ isPast: true, windows: [{ startsAt: '08:00' }] });
    expect(await day(TODAY)).toMatchObject({ isPast: false });
  });

  it('AGEN-42 AGEN-27 tells that a date is closed, with the reason when there is one', async () => {
    await sql('INSERT INTO schedule_closures VALUES ($1, $2, $3), ($1, $4, NULL)', [
      schedule.stores.a,
      SECOND,
      'Feriado',
      THIRD,
    ]);

    expect(await day(SECOND)).toMatchObject({ closure: { reason: 'Feriado' } });
    expect(await day(THIRD)).toMatchObject({ closure: { reason: null } });
  });

  it('AGEN-29 changes the places of one date only, and keeps the week', async () => {
    const [id] = await saveWeek(window());

    const answer = await schedule.adjust(SECOND, id!, { capacity: 4 });

    expect(answer).toMatchObject({
      status: 200,
      body: { date: SECOND, windows: [{ capacity: 4, followsWeek: false }] },
    });
    expect(await day(THIRD)).toMatchObject({ windows: [{ capacity: 10, followsWeek: true }] });
    expect((await schedule.readWeek()).body).toMatchObject({ windows: [{ capacity: 10 }] });
    await expect(reserve(id!, SECOND, 5)).rejects.toMatchObject({ code: 'SLOT_UNAVAILABLE' });
  });

  it('AGEN-30 AGEN-33 accepts 7 places for 7 reserved, and refuses 6', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, SECOND, 7);

    expect(await schedule.adjust(SECOND, id!, { capacity: 6 })).toMatchObject({
      status: 409,
      body: { code: 'CAPACITY_BELOW_RESERVED', details: { reservedUnits: 7 } },
    });
    expect(await records()).toMatchObject([{ capacity_units: 10, reserved_units: 7 }]);

    expect(await schedule.adjust(SECOND, id!, { capacity: 7 })).toMatchObject({ status: 200 });
    expect(await records()).toMatchObject([{ capacity_units: 7, reserved_units: 7 }]);
  });

  it('AGEN-34 never leaves more reserved than places, in 20 disputes', async () => {
    const [id] = await saveWeek(window());
    const dates = Array.from({ length: 20 }, (_, week) =>
      new Date(Date.UTC(2027, 0, 9 + 7 * week)).toISOString().slice(0, 10),
    );
    await sql('UPDATE tenants SET max_advance_days = 365 WHERE id = $1', [schedule.stores.a]);

    for (const date of dates) {
      await reserve(id!, date, 5);
      const [reduction, reservation] = await Promise.all([
        schedule.adjust(date, id!, { capacity: 5 }),
        reserve(id!, date).then(
          () => 'accepted',
          () => 'refused',
        ),
      ]);

      // One goes first, and the other is refused.
      expect([reduction.status, reservation], date).toEqual(
        reservation === 'accepted' ? [409, 'accepted'] : [200, 'refused'],
      );
    }
    expect(await sql('SELECT 1 FROM capacity_slots WHERE reserved_units > capacity_units')).toEqual(
      [],
    );
  });

  it.each([0, 100, 1.5, '8', undefined])('AGEN-76 refuses %s places', async (capacity) => {
    const [id] = await saveWeek(window());

    expect(await schedule.adjust(SECOND, id!, { capacity })).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'capacity', code: 'INVALID_CAPACITY' }] },
    });
    expect(await records()).toEqual([]);
  });

  it.each(['2027-02-30', '02-01-2027', '0000-01-01'])(
    'AGEN-76 refuses the date %s, to read and to change',
    async (date) => {
      const [id] = await saveWeek(window());
      const refusal = { status: 422, body: { fields: [{ path: 'date', code: 'INVALID_DATE' }] } };

      expect(await schedule.readDay(date)).toMatchObject(refusal);
      expect(await schedule.adjust(date, id!, { capacity: 5 })).toMatchObject(refusal);
    },
  );

  it('AGEN-78 refuses to change a date before today, and accepts today', async () => {
    const [id] = await saveWeek(window());

    expect(await schedule.adjust(PAST, id!, { capacity: 5 })).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'date', code: 'PAST_DATE' }] },
    });
    expect(await records()).toEqual([]);

    expect(await schedule.adjust(TODAY, id!, { capacity: 5 })).toMatchObject({ status: 200 });
  });

  it('AGEN-65 answers 404 to a time that the date does not have, and creates nothing', async () => {
    const [id] = await saveWeek(window());

    for (const [date, windowId] of [
      [SUNDAY, id!],
      [SECOND, UNKNOWN_ID],
      [SECOND, 'not-an-id'],
    ] as const) {
      expect(await schedule.adjust(date, windowId, { capacity: 5 }), windowId).toMatchObject({
        status: 404,
        body: { code: 'NOT_FOUND' },
      });
    }
    expect(await records()).toEqual([]);
  });

  it('AGEN-57 keeps the dates of another store apart', async () => {
    await saveWeek(window('14:00', '18:00'));
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const [ofB] = await ids(schedule.stores.b);
    await reserve(ofB!, SECOND, 3, schedule.stores.b);
    const before = await records();

    expect((await day(SECOND)).windows).toMatchObject([{ startsAt: '14:00', reserved: 0 }]);
    for (const date of [SECOND, THIRD]) {
      expect(await schedule.adjust(date, ofB!, { capacity: 5 })).toMatchObject({ status: 404 });
    }
    expect(await records()).toEqual(before);
  });

  it('AGEN-53 AGEN-55 lets staff read a date and refuses every change the same way', async () => {
    const [id] = await saveWeek(window());

    expect(await day(SECOND, schedule.staff)).toMatchObject({ windows: [{ id }] });
    for (const windowId of [id!, UNKNOWN_ID]) {
      const answer = await schedule.adjust(SECOND, windowId, { capacity: 5 }, schedule.staff);
      expect(answer).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
    }
    expect(await records()).toEqual([]);
  });

  it('AGEN-82 answers 401 without a session and 403 to a revoked membership', async () => {
    const [id] = await saveWeek(window());
    for (const answer of [
      await schedule.readDay(SECOND, null),
      await schedule.adjust(SECOND, id!, { capacity: 5 }, null),
    ]) {
      expect(answer).toMatchObject({ status: 401, body: { code: 'UNAUTHENTICATED' } });
    }

    await schedule.api.changeMembership(schedule.owner, 'revoked_at = now()');

    for (const answer of [
      await schedule.readDay(SECOND),
      await schedule.adjust(SECOND, id!, { capacity: 5 }),
    ]) {
      expect(answer).toMatchObject({ status: 403, body: { code: 'NO_ACTIVE_STORE' } });
    }
    expect(await records()).toEqual([]);
  });
});
