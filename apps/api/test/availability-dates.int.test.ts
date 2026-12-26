import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadAvailability } from '../src/scheduling/application/read-availability.js';
import { Reservations } from '../src/scheduling/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { ScheduleApi, window } from './schedule-api.js';
import { loadTestEnv } from './test-env.js';

// Two Saturdays and the Friday between them.
const SATURDAY = '2027-01-02';
const FRIDAY = '2027-01-08';
const NEXT_SATURDAY = '2027-01-09';
// 10h of the first Saturday in São Paulo.
const TEN = new Date('2027-01-02T13:00:00.000Z');

describe('what each date offers', () => {
  let schedule: ScheduleApi;
  let availability: ReadAvailability;
  let reservations: Reservations;

  beforeAll(async () => {
    schedule = await ScheduleApi.start();
    availability = schedule.api.app.app.get(ReadAvailability);
    reservations = schedule.api.app.app.get(Reservations);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEN });
    await schedule.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await schedule?.api.stop();
  });

  async function saveWeek(...windows: ReturnType<typeof window>[]): Promise<string[]> {
    expect((await schedule.saveWeek(windows, { minLeadHours: 4 })).status).toBe(200);
    return (await schedule.rows()).filter((row) => row.is_active).map(({ id }) => id);
  }

  const read = (database: DatabaseService = schedule.api.service) =>
    database.withTenant(schedule.stores.a, (tx) => availability.listAll(tx));

  const dayOf = async (date: string) => (await read()).dates.find((day) => day.date === date)!;

  const reserve = (windowId: string, units: number, date = NEXT_SATURDAY) =>
    schedule.api.service.withTenant(schedule.stores.a, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const setStore = (assignment: string) =>
    schedule.api.database.queryAsSuperuser(`UPDATE tenants SET ${assignment} WHERE id = $1`, [
      schedule.stores.a,
    ]);

  const open = (id: string, startsAt: string, endsAt: string, vacancies: number) => ({
    id,
    startsAt,
    endsAt,
    vacancies,
    isPastLeadTime: false,
  });

  it('HORA-02 HORA-03 takes the reserved arrangements from the record, or shows the week', async () => {
    const [id] = await saveWeek(window());
    // A reservation is how an order that still waits for payment keeps its places.
    await reserve(id!, 3);

    expect(await dayOf(NEXT_SATURDAY)).toEqual({
      date: NEXT_SATURDAY,
      isClosed: false,
      windows: [open(id!, '08:00', '12:00', 7)],
    });
    expect((await dayOf('2027-01-16')).windows).toEqual([open(id!, '08:00', '12:00', 10)]);
  });

  it('HORA-07 HORA-73 tells by the second when the notice of a time ended', async () => {
    await saveWeek(window('14:00', '18:00'), window('18:00', '20:00'));
    const notices = async () =>
      (await dayOf(SATURDAY)).windows.map(({ isPastLeadTime }) => isPastLeadTime);

    expect(await notices()).toEqual([false, false]);
    vi.setSystemTime(new Date(TEN.getTime() + 1_000));
    expect(await notices()).toEqual([true, false]);
  });

  it('HORA-08 offers from today to the limit of days of the store, and no date after it', async () => {
    vi.setSystemTime(new Date('2027-03-01T15:00:00Z'));
    await setStore('max_advance_days = 30');

    const { today, dates } = await read();

    expect(today).toBe('2027-03-01');
    expect(dates).toHaveLength(31);
    expect([dates[0]!.date, dates.at(-1)!.date]).toEqual(['2027-03-01', '2027-03-31']);
  });

  it('HORA-49 takes today from the time zone of the store', async () => {
    vi.setSystemTime(new Date('2027-05-07T02:00:00Z'));

    const { today, dates } = await read();

    expect(today).toBe('2027-05-06');
    expect(dates[0]!.date).toBe('2027-05-06');
  });

  it('HORA-09 HORA-62 leaves a blocked time out, and closes a date with blocked ones only', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(morning!, 1);
    expect((await schedule.block(NEXT_SATURDAY, morning!)).status).toBe(200);

    expect((await dayOf(NEXT_SATURDAY)).windows).toEqual([open(afternoon!, '14:00', '18:00', 10)]);

    expect((await schedule.block(NEXT_SATURDAY, afternoon!)).status).toBe(200);
    expect(await dayOf(NEXT_SATURDAY)).toEqual({
      date: NEXT_SATURDAY,
      isClosed: true,
      windows: [],
    });
  });

  it('HORA-10 HORA-72 closes a closed date and a date with no time, and no other', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, 1);
    const closed = await schedule.close(NEXT_SATURDAY, { expectedReservedUnits: 1 });
    expect(closed.status).toBe(204);

    for (const date of [NEXT_SATURDAY, FRIDAY]) {
      expect(await dayOf(date)).toEqual({ date, isClosed: true, windows: [] });
    }
    expect((await dayOf(SATURDAY)).isClosed).toBe(false);
  });

  it('HORA-11 keeps a time that left the week in the date that has its record', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, 4);
    await saveWeek();

    expect((await dayOf(NEXT_SATURDAY)).windows).toEqual([open(id!, '08:00', '12:00', 6)]);
    expect(await dayOf('2027-01-16')).toMatchObject({ isClosed: true, windows: [] });
  });

  it('HORA-12 leaves a new time out of the date where it crosses a record of an old one', async () => {
    const [old] = await saveWeek(window());
    await reserve(old!, 1);
    const [first, second] = await saveWeek(window('08:00', '10:00'), window('10:00', '12:00'));

    expect((await dayOf(NEXT_SATURDAY)).windows).toEqual([open(old!, '08:00', '12:00', 9)]);
    expect((await dayOf('2027-01-16')).windows).toEqual([
      open(first!, '08:00', '10:00', 10),
      open(second!, '10:00', '12:00', 10),
    ]);
  });

  it('HORA-64 uses the record in one time and the new number of the week in the other', async () => {
    const [first] = await saveWeek(window('08:00', '10:00'), window('10:00', '12:00'));
    await reserve(first!, 2);
    const [, second] = await saveWeek(
      window('08:00', '10:00'),
      window('10:00', '12:00', { capacity: 3 }),
    );

    expect((await dayOf(NEXT_SATURDAY)).windows).toEqual([
      open(first!, '08:00', '10:00', 8),
      open(second!, '10:00', '12:00', 3),
    ]);
  });

  it('HORA-55 reads only the store asked for, even where row-level security does not apply', async () => {
    const url = schedule.api.database.container.getConnectionUri();
    // The superuser passes every policy: only the filters of the query are left.
    const unprotected = new DatabaseService(loadTestEnv({ DATABASE_URL: url }));
    try {
      const [mine] = await saveWeek(window());
      await schedule.saveWeek([window('14:00', '18:00')], {}, schedule.ownerOfB);
      const [ofB] = await schedule.rows(schedule.stores.b);
      await schedule.api.service.withTenant(schedule.stores.b, (tx) =>
        reservations.reserve(tx, { windowId: ofB!.id, date: NEXT_SATURDAY, units: 1 }),
      );
      const closed = await schedule.close(
        NEXT_SATURDAY,
        { expectedReservedUnits: 1 },
        schedule.ownerOfB,
      );
      expect(closed.status).toBe(204);

      const { dates } = await read(unprotected);

      for (const date of [NEXT_SATURDAY, '2027-01-16']) {
        expect(dates.find((day) => day.date === date)!.windows, date).toEqual([
          open(mine!, '08:00', '12:00', 10),
        ]);
      }
    } finally {
      await unprotected.onApplicationShutdown();
    }
  });
});
