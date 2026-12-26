import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { ScheduleApi, window } from './schedule-api.js';

// Four Saturdays. The clock is at 12h of the second one, in São Paulo.
const PAST = '2026-12-26';
const TODAY = '2027-01-02';
const SECOND = '2027-01-09';
const THIRD = '2027-01-16';
const NOON = new Date('2027-01-02T15:00:00.000Z');
const UNAVAILABLE = { code: 'SLOT_UNAVAILABLE' };

describe('dates that keep the old schedule', () => {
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

  /** Saves the week of store A and gives the dates that the answer says were kept. */
  async function save(...windows: ReturnType<typeof window>[]): Promise<string[]> {
    const answer = await schedule.saveWeek(windows);
    expect(answer.status).toBe(200);
    return (answer.body as { unchangedDates: string[] }).unchangedDates;
  }

  /** The ids of the times of the week, in the order of their start. */
  const ids = async (tenantId = schedule.stores.a) =>
    (await schedule.rows(tenantId)).filter((row) => row.is_active).map(({ id }) => id);

  const reserve = (windowId: string, date: string, units = 1, tenantId = schedule.stores.a) =>
    schedule.api.service.withTenant(tenantId, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const records = () =>
    schedule.api.database.queryAsSuperuser(
      `SELECT slot_date::text, to_char(starts_at, 'HH24:MI') AS starts_at,
              to_char(ends_at, 'HH24:MI') AS ends_at, capacity_units, reserved_units, is_blocked
       FROM capacity_slots ORDER BY slot_date, starts_at`,
    );

  it('AGEN-23 keeps no date on the first save, nor when the same week is saved again', async () => {
    expect(await save(window())).toEqual([]);
    const [id] = await ids();
    await reserve(id!, SECOND);

    expect(await save(window())).toEqual([]);
  });

  it('AGEN-25 keeps the places and the reservations of a date when the week has fewer', async () => {
    await save(window());
    const [id] = await ids();
    await reserve(id!, SECOND, 7);

    expect(await save(window('08:00', '12:00', { capacity: 5 }))).toEqual([SECOND]);

    expect(await records()).toMatchObject([{ capacity_units: 10, reserved_units: 7 }]);
  });

  it('AGEN-17 keeps the record of a removed time as it was, blocked too', async () => {
    await save(window());
    const [id] = await ids();
    await reserve(id!, SECOND, 3);
    await schedule.api.database.queryAsSuperuser('UPDATE capacity_slots SET is_blocked = true');
    const before = await records();

    expect(await save()).toEqual([SECOND]);

    expect(await records()).toEqual(before);
  });

  it('AGEN-18 AGEN-19 AGEN-22 keeps the old time where it has a record and uses the new ones elsewhere', async () => {
    await save(window());
    const [old] = await ids();
    await reserve(old!, SECOND);

    expect(await save(window('08:00', '10:00'), window('10:00', '12:00'))).toEqual([SECOND]);

    const [early, late] = await ids();
    await expect(reserve(old!, SECOND)).resolves.toBeDefined();
    await expect(reserve(early!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    await expect(reserve(late!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    await expect(reserve(early!, THIRD)).resolves.toBeDefined();
    await expect(reserve(late!, THIRD)).resolves.toBeDefined();
    await expect(reserve(old!, THIRD)).rejects.toMatchObject(UNAVAILABLE);
  });

  it('AGEN-74 AGEN-22 lists each date once, from today on and in order', async () => {
    await save(window(), window('14:00', '18:00'));
    const [morning, afternoon] = await ids();
    vi.setSystemTime(new Date('2026-12-20T15:00:00Z'));
    await reserve(morning!, PAST);
    vi.setSystemTime(NOON);
    await reserve(morning!, THIRD);
    await reserve(afternoon!, TODAY);
    await reserve(morning!, SECOND);
    await reserve(afternoon!, SECOND);

    expect(await save()).toEqual([TODAY, SECOND, THIRD]);
  });

  it('AGEN-72 AGEN-73 does not list a date that only has a record of another time', async () => {
    const early = window('08:00', '10:00');
    await save(early, window('10:00', '12:00'));
    const [first, second] = await ids();
    await reserve(first!, SECOND);

    expect(await save(early, window('10:00', '12:00', { capacity: 2 }))).toEqual([]);

    await expect(reserve(second!, SECOND, 3)).rejects.toMatchObject(UNAVAILABLE);
    await expect(reserve(second!, SECOND, 2)).resolves.toBeDefined();
    expect(await save(early)).toEqual([SECOND]);
  });

  it('AGEN-73 does not list a date for a time of another weekday', async () => {
    await save(window());
    const [id] = await ids();
    await reserve(id!, SECOND);

    expect(await save(window(), window('08:00', '12:00', { weekday: 0 }))).toEqual([]);
  });

  it('AGEN-103 offers the new time beside the old record only when they do not cross', async () => {
    await save(window());
    const [old] = await ids();
    await reserve(old!, SECOND);

    expect(await save(window('14:00', '18:00'))).toEqual([SECOND]);

    const [apart] = await ids();
    await expect(reserve(old!, SECOND)).resolves.toBeDefined();
    await expect(reserve(apart!, SECOND)).resolves.toBeDefined();
  });

  it('AGEN-103 AGEN-22 lists the date where the old record hides the new time', async () => {
    await save(window());
    const [old] = await ids();
    await reserve(old!, SECOND);
    expect(await save()).toEqual([SECOND]);

    // The record is of a time removed before, and still hides the one that is created now.
    expect(await save(window('10:00', '14:00'))).toEqual([SECOND]);

    const [crossing] = await ids();
    await expect(reserve(crossing!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    // The hidden time changes nothing there when it leaves the week.
    expect(await save()).toEqual([]);
  });

  it('AGEN-22 counts a change of places of a time that an old record hides', async () => {
    await save(window());
    const [old] = await ids();
    await reserve(old!, SECOND);
    await save(window('10:00', '14:00'));

    expect(await save(window('10:00', '14:00', { capacity: 4 }))).toEqual([SECOND]);
  });

  it('AGEN-23 does not list the dates of another store', async () => {
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const [ofB] = await ids(schedule.stores.b);
    await reserve(ofB!, SECOND, 1, schedule.stores.b);
    await save(window());

    expect(await save()).toEqual([]);
  });
});
