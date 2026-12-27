import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { ScheduleApi, window } from './schedule-api.js';

// A Saturday and the Saturdays after it.
const SATURDAY = '2027-01-02';
const SECOND = '2027-01-09';
const THIRD = '2027-01-16';
// 10h of that Saturday in São Paulo.
const TEN = new Date('2027-01-02T13:00:00.000Z');
const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };

// A published store needs a phone and a way to hand the order over.
const PUBLISHED = `is_published = true, max_advance_days = 20, phone = '41900000210',
  pickup_address = 'Rua das Camélias, 210'`;

interface Day {
  date: string;
  isClosed: boolean;
  windows: { id: string; startsAt: string; vacancies: number; isPastLeadTime: boolean }[];
}

interface Availability {
  today: string;
  days: Day[];
  previousDate: string | null;
  nextDate: string | null;
  firstAvailable: { date: string; windowId: string; startsAt: string; endsAt: string } | null;
}

describe('available times of the storefront', () => {
  let schedule: ScheduleApi;
  let reservations: Reservations;

  beforeAll(async () => {
    schedule = await ScheduleApi.start();
    reservations = schedule.api.app.app.get(Reservations);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEN });
    await schedule.reset();
    await setStore(PUBLISHED);
    await setStore(PUBLISHED, schedule.stores.b);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await schedule?.api.stop();
  });

  const sql = (text: string, values: unknown[] = []) =>
    schedule.api.database.queryAsSuperuser(text, values);

  const setStore = (assignment: string, tenantId = schedule.stores.a) =>
    sql(`UPDATE tenants SET ${assignment} WHERE id = $1`, [tenantId]);

  /** As a visitor, with no account. */
  const ask = (query = 'quantity=1', slug = 'loja-a') =>
    schedule.api.send('GET', `/stores/${slug}/availability?${query}`);

  async function read(query?: string, slug?: string): Promise<Availability> {
    const answer = await ask(query, slug);
    expect(answer.status, answer.text).toBe(200);
    return answer.body as Availability;
  }

  async function saveWeek(...windows: ReturnType<typeof window>[]): Promise<string[]> {
    expect((await schedule.saveWeek(windows)).status).toBe(200);
    return (await schedule.rows()).filter((row) => row.is_active).map(({ id }) => id);
  }

  const reserve = (windowId: string, date: string, units: number) =>
    schedule.api.service.withTenant(schedule.stores.a, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const datesOf = ({ days }: Availability) => days.map(({ date }) => date);

  it('HORA-04 HORA-14 answers 7 days from today with each time and the first that fits', async () => {
    const [id] = await saveWeek(window('14:00', '18:00'));
    const open = { id, startsAt: '14:00', endsAt: '18:00', vacancies: 10, isPastLeadTime: false };
    const closed = (date: string) => ({ date, isClosed: true, windows: [] });

    expect(await read()).toEqual({
      today: SATURDAY,
      days: [
        { date: SATURDAY, isClosed: false, windows: [open] },
        closed('2027-01-03'),
        closed('2027-01-04'),
        closed('2027-01-05'),
        closed('2027-01-06'),
        closed('2027-01-07'),
        closed('2027-01-08'),
      ],
      previousDate: null,
      nextDate: SECOND,
      firstAvailable: { date: SATURDAY, windowId: id, startsAt: '14:00', endsAt: '18:00' },
    });
  });

  it('HORA-04 opens the group of the first time with room for the whole order', async () => {
    const [id] = await saveWeek(window('14:00', '18:00', { capacity: 3 }));
    await reserve(id!, SATURDAY, 1);
    await reserve(id!, SECOND, 2);

    expect((await read('quantity=2')).firstAvailable).toMatchObject({ date: SATURDAY });
    const three = await read('quantity=3');
    expect(three.firstAvailable).toMatchObject({ date: THIRD, windowId: id });
    expect(three.days[0]!.date).toBe(THIRD);
  });

  it('HORA-15 HORA-53 moves between the groups up to the limit of days of the store', async () => {
    await saveWeek(window('14:00', '18:00'));

    const second = await read(`quantity=1&date=${SECOND}`);
    expect(datesOf(second)).toHaveLength(7);
    expect(second).toMatchObject({ previousDate: SATURDAY, nextDate: THIRD });

    // 20 days ahead: the last group has the 7 days that end at the limit.
    const last = await read('quantity=1&date=2028-06-01');
    expect([datesOf(last)[0], datesOf(last).at(-1)]).toEqual([THIRD, '2027-01-22']);
    expect(last).toMatchObject({ previousDate: SECOND, nextDate: null });

    expect(datesOf(await read('quantity=1&date=2020-01-01'))[0]).toBe(SATURDAY);
  });

  it('HORA-53 answers 7 days when the store sells 365 days ahead', async () => {
    await saveWeek(window('14:00', '18:00'));
    await setStore('max_advance_days = 365');

    expect(datesOf(await read())).toHaveLength(7);
    const last = await read('quantity=1&date=2099-01-01');
    expect(datesOf(last).at(-1)).toBe('2028-01-02');
    expect(last.nextDate).toBeNull();
  });

  it('HORA-47 passes over a time that ended its notice, is blocked or is closed', async () => {
    const [early, late] = await saveWeek(window('11:00', '12:00'), window('14:00', '18:00'));
    const first = async () => (await read()).firstAvailable;

    // The notice of 2 hours of the time of 11h ended.
    expect(await first()).toMatchObject({ date: SATURDAY, windowId: late });
    expect((await schedule.block(SATURDAY, late!)).status).toBe(200);
    expect(await first()).toMatchObject({ date: SECOND, windowId: early });
    expect((await schedule.close(SECOND)).status).toBe(204);
    expect(await first()).toMatchObject({ date: THIRD, windowId: early });
    await setStore('max_advance_days = 13');
    expect(await first()).toBeNull();
  });

  it('HORA-70 shows the group of today when no date has a time that fits', async () => {
    await saveWeek(window('14:00', '18:00', { capacity: 2 }));

    const answer = await read('quantity=3');

    expect(answer.firstAvailable).toBeNull();
    expect(answer.days[0]!.date).toBe(SATURDAY);
  });

  it('HORA-75 AGEN-81 shows a closed date as closed and never says why', async () => {
    await saveWeek(window('14:00', '18:00'));
    const reason = 'Luto na família';
    expect((await schedule.close(SATURDAY, { reason })).status).toBe(204);

    const answer = await ask(`quantity=1&date=${SATURDAY}`);

    expect((answer.body as Availability).days[0]).toEqual({
      date: SATURDAY,
      isClosed: true,
      windows: [],
    });
    expect(answer.text).not.toContain('Luto');
    expect(answer.text).not.toContain('reason');
  });

  it('HORA-36 creates and changes no record when the times are asked for', async () => {
    const [id] = await saveWeek(window('14:00', '18:00'));
    await reserve(id!, SECOND, 3);
    const records = () => sql('SELECT * FROM capacity_slots ORDER BY id');
    const before = await records();

    for (const date of [SATURDAY, SECOND, THIRD]) await read(`quantity=2&date=${date}`);

    expect(await records()).toEqual(before);
  });

  it.each(['', '0', '21', '-1', '1.5', '1,5', '1e1', ' 2', 'dois'])(
    'HORA-51 refuses the quantity "%s" and gives no time',
    async (quantity) => {
      await saveWeek(window('14:00', '18:00'));

      for (const query of [`quantity=${encodeURIComponent(quantity)}`, '']) {
        const answer = await ask(query);

        expect(answer.status).toBe(422);
        expect(answer.body).toMatchObject({
          fields: [{ path: 'quantity', code: 'INVALID_QUANTITY' }],
        });
        expect(answer.text).not.toContain('days');
      }
    },
  );

  it('HORA-51 takes the quantities from 1 to 20', async () => {
    await saveWeek(window('14:00', '18:00', { capacity: 20 }));

    for (const quantity of [1, 20]) {
      expect((await read(`quantity=${quantity}`)).firstAvailable).not.toBeNull();
    }
  });

  it.each(['', 'amanha', '2027-02-30', '2027-1-9', '0000-01-01'])(
    'HORA-53 refuses the date "%s"',
    async (date) => {
      const answer = await ask(`quantity=1&date=${date}`);

      expect(answer.status).toBe(422);
      expect(answer.body).toMatchObject({ fields: [{ path: 'date', code: 'INVALID_DATE' }] });
    },
  );

  it('HORA-54 answers the same 404 for a store that is not published or does not exist', async () => {
    await setStore('is_published = false', schedule.stores.b);

    // The route exists: the published store answers it.
    expect((await ask()).status).toBe(200);
    for (const query of ['quantity=1', 'quantity=0']) {
      for (const slug of ['loja-b', 'nao-existe']) {
        expect(await ask(query, slug), `${slug} ${query}`).toMatchObject({
          status: 404,
          body: NOT_FOUND,
        });
      }
    }
  });

  it('HORA-55 gives each store only its own times of the same day', async () => {
    const [ofA] = await saveWeek(window('14:00', '18:00'));
    await schedule.saveWeek([window('15:00', '16:00', { capacity: 4 })], {}, schedule.ownerOfB);
    const [ofB] = await schedule.rows(schedule.stores.b);

    const a = await read();
    const b = await read('quantity=1', 'loja-b');

    expect(a.days[0]!.windows).toMatchObject([{ id: ofA, startsAt: '14:00', vacancies: 10 }]);
    expect(b.days[0]!.windows).toMatchObject([{ id: ofB!.id, startsAt: '15:00', vacancies: 4 }]);
    expect(b.firstAvailable).toMatchObject({ windowId: ofB!.id });
  });

  it('CHEC-49 gives the first time with room after the one that was refused', async () => {
    const [early, late] = await saveWeek(window('11:00', '12:00'), window('14:00', '18:00'));

    const answer = await read(`quantity=1&after=${SECOND}T11:00`);
    expect(answer.firstAvailable).toMatchObject({ date: SECOND, windowId: late });
    expect(datesOf(answer)[0]).toBe(SECOND);

    // After the last time of a date comes the next date, and the days shown go with it.
    const next = await read(`quantity=1&after=${SECOND}T14:00`);
    expect(next.firstAvailable).toMatchObject({ date: THIRD, windowId: early });
    expect(datesOf(next)[0]).toBe(THIRD);
  });

  it('CHEC-50 gives no time when there is none after it', async () => {
    await saveWeek(window('14:00', '18:00'));

    const answer = await read(`quantity=1&after=${THIRD}T14:00`);

    expect(answer.firstAvailable).toBeNull();
    expect(datesOf(answer)[0]).toBe(SATURDAY);
  });

  it.each([
    '',
    SECOND,
    `${SECOND}T24:00`,
    `${SECOND}T10:00Z`,
    `${SECOND}T10:00T`,
    '2027-02-30T10:00',
    '0000-01-01T10:00',
  ])('CHEC-49 answers 422 to after=%s', async (after) => {
    const answer = await ask(`quantity=1&after=${after}`);

    expect(answer.status, answer.text).toBe(422);
    expect(answer.body).toMatchObject({ fields: [{ path: 'after', code: 'INVALID_DATE' }] });
  });
});
