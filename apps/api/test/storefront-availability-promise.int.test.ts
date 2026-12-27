import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { addDays } from '../src/scheduling/domain/store-date.js';
import { ConflictError } from '../src/shared/errors/app-errors.js';
import { ScheduleApi, window } from './schedule-api.js';

// A Saturday, the Saturdays after it and the last date that the store sells.
const SATURDAY = '2027-01-02';
const SECOND = '2027-01-09';
const THIRD = '2027-01-16';
const DAYS_AHEAD = 20;
// 10h of that Saturday in São Paulo.
const TEN = new Date('2027-01-02T13:00:00.000Z');
const QUANTITY = 3;
// A time is refused either for lack of places or for not selling.
const REFUSED = { code: expect.stringMatching(/^SLOT_(FULL|UNAVAILABLE)$/) };

interface Day {
  date: string;
  windows: { id: string; vacancies: number; isPastLeadTime: boolean }[];
}

describe('what the storefront shows and the reservation accepts', () => {
  let schedule: ScheduleApi;
  let reservations: Reservations;

  beforeAll(async () => {
    schedule = await ScheduleApi.start();
    reservations = schedule.api.app.app.get(Reservations);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEN });
    await schedule.reset();
    await sql(
      `UPDATE tenants SET is_published = true, max_advance_days = ${DAYS_AHEAD},
       phone = '41900000210', pickup_address = 'Rua das Camélias, 210' WHERE id = $1`,
      [schedule.stores.a],
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await schedule?.api.stop();
  });

  const sql = (text: string, values: unknown[] = []) =>
    schedule.api.database.queryAsSuperuser(text, values);

  async function saveWeek(...windows: ReturnType<typeof window>[]): Promise<string[]> {
    expect((await schedule.saveWeek(windows)).status).toBe(200);
    return (await schedule.rows()).filter((row) => row.is_active).map(({ id }) => id);
  }

  const reserve = (windowId: string, date: string, units: number) =>
    schedule.api.service.withTenant(schedule.stores.a, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  /** Every group of days, as a visitor moves through them. */
  async function readEveryDay(): Promise<Day[]> {
    const days: Day[] = [];
    let date: string | null = SATURDAY;
    while (date) {
      const path = `/stores/loja-a/availability?quantity=${QUANTITY}&date=${date}`;
      const answer = await schedule.api.send('GET', path);
      expect(answer.status, answer.text).toBe(200);
      const group = answer.body as { days: Day[]; nextDate: string | null };
      days.push(...group.days);
      date = group.nextDate;
    }
    return days;
  }

  const shownAsPossible = (days: Day[]) =>
    days.flatMap(({ date, windows }) =>
      windows
        .filter((time) => !time.isPastLeadTime && time.vacancies >= QUANTITY)
        .map(({ id }) => `${date} ${id}`),
    );

  /** Tries each time the store ever had in each date, one day past the limit included. */
  async function reserveEverything(): Promise<string[]> {
    const windows = await schedule.rows();
    const accepted: string[] = [];
    for (let passed = 0; passed <= DAYS_AHEAD + 1; passed += 1) {
      const date = addDays(SATURDAY, passed);
      for (const { id } of windows) {
        try {
          await reserve(id, date, QUANTITY);
          accepted.push(`${date} ${id}`);
        } catch (error) {
          expect(error).toMatchObject(REFUSED);
        }
      }
    }
    return accepted;
  }

  it('HORA-03 HORA-04 reserves every time shown as possible and none of the others', async () => {
    // Too close to 10h for the notice of 2 hours, in the first Saturday only.
    const soon = window('10:30', '11:00');
    const [late, early, noon, afternoon] = await saveWeek(
      soon,
      window('11:00', '12:00'),
      window('12:00', '13:00', { capacity: QUANTITY }),
      window('14:00', '18:00', { capacity: 5 }),
    );
    // Too few places left, a blocked time, a closed date and a time that left the week.
    await reserve(afternoon!, SECOND, 3);
    expect((await schedule.block(SECOND, noon!)).status).toBe(200);
    expect((await schedule.close(THIRD)).status).toBe(204);
    await reserve(early!, SECOND, 1);
    await saveWeek(
      soon,
      window('12:00', '13:00', { capacity: QUANTITY }),
      window('14:00', '18:00', { capacity: 5 }),
    );

    const shown = shownAsPossible(await readEveryDay());

    // The second Saturday keeps the time that left the week, and not the two that lack places.
    expect(shown.sort()).toEqual(
      [
        `${SATURDAY} ${noon}`,
        `${SATURDAY} ${afternoon}`,
        `${SECOND} ${late}`,
        `${SECOND} ${early}`,
      ].sort(),
    );
    expect((await reserveEverything()).sort()).toEqual(shown);
  });

  it('HORA-58 refuses with 409 the place that was taken after it was shown', async () => {
    const [id] = await saveWeek(window('14:00', '18:00', { capacity: QUANTITY }));
    expect(shownAsPossible(await readEveryDay())).toContain(`${SECOND} ${id}`);

    let second!: Promise<unknown>;
    // The first takes the places and only confirms after the second is waiting for it.
    await schedule.api.service.withTenant(schedule.stores.a, async (tx) => {
      await reservations.reserve(tx, { windowId: id!, date: SECOND, units: QUANTITY });
      second = reserve(id!, SECOND, QUANTITY).catch((error: unknown) => error);
      await vi.waitFor(async () => {
        expect(await sql(`SELECT 1 FROM pg_locks WHERE NOT granted`)).toHaveLength(1);
      });
    });

    expect(await second).toBeInstanceOf(ConflictError);
    expect(await second).toMatchObject({ code: 'SLOT_FULL' });
    expect(shownAsPossible(await readEveryDay())).not.toContain(`${SECOND} ${id}`);
    expect(await sql('SELECT reserved_units FROM capacity_slots')).toEqual([
      { reserved_units: QUANTITY },
    ]);
  });
});
