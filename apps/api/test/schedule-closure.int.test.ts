import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { ScheduleApi, window } from './schedule-api.js';
import { loadTestEnv } from './test-env.js';

// Three Saturdays. The clock is at 12h of the first.
const TODAY = '2027-01-02';
const SECOND = '2027-01-09';
const THIRD = '2027-01-16';
const PAST = '2026-12-26';
const NOON = new Date('2027-01-02T15:00:00.000Z');
const UNAVAILABLE = { code: 'SLOT_UNAVAILABLE' };

describe('closing a date', () => {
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

  const reserve = (windowId: string, date: string, units = 1, tenantId = schedule.stores.a) =>
    schedule.api.service.withTenant(tenantId, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  const closures = () =>
    schedule.api.database.queryAsSuperuser(
      'SELECT closed_date::text AS date, reason FROM schedule_closures ORDER BY closed_date',
    );

  const list = async (query = '') => (await schedule.listClosures(query)).body;

  it('AGEN-41 AGEN-44 lists the closed dates from today on, in order, with the reason', async () => {
    for (const [date, body] of [
      [THIRD, { reason: '  Folga da equipe  ' }],
      [TODAY, { reason: '   ' }],
      [SECOND, { reason: null }],
    ] as const) {
      expect((await schedule.close(date, body)).status).toBe(204);
    }
    // A date that already ended: only the clock can close it.
    vi.setSystemTime(new Date('2026-12-26T12:00:00Z'));
    await schedule.close(PAST);
    vi.setSystemTime(NOON);

    const items = [
      { date: TODAY, reason: null },
      { date: SECOND, reason: null },
      { date: THIRD, reason: 'Folga da equipe' },
    ];
    expect(await list()).toEqual({ items, page: 1, pageSize: 20, totalItems: 3 });
    expect(await list('?page=2&pageSize=2')).toEqual({
      items: [items[2]],
      page: 2,
      pageSize: 2,
      totalItems: 3,
    });
    expect(await schedule.listClosures('?pageSize=0')).toMatchObject({ status: 422 });
  });

  it('AGEN-58 keeps in the list a date that is still today where the store is', async () => {
    await schedule.close(TODAY);

    // Already the 3rd in UTC, and still the 2nd in São Paulo.
    vi.setSystemTime(new Date('2027-01-03T02:00:00Z'));
    expect(await list()).toMatchObject({ items: [{ date: TODAY }], totalItems: 1 });

    vi.setSystemTime(new Date('2027-01-03T03:00:00Z'));
    expect(await list()).toMatchObject({ items: [], totalItems: 0 });
  });

  it('AGEN-79 closes a date without a reason', async () => {
    expect((await schedule.close(SECOND)).status).toBe(204);

    expect(await closures()).toEqual([{ date: SECOND, reason: null }]);
  });

  it('AGEN-80 accepts a reason of 100 characters, and refuses 101', async () => {
    expect(await schedule.close(SECOND, { reason: '🌷'.repeat(101) })).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'reason', code: 'TOO_LONG' }] },
    });
    expect(await closures()).toEqual([]);

    expect((await schedule.close(SECOND, { reason: '🌷'.repeat(100) })).status).toBe(204);
  });

  it.each([-1, 1.5, '0', null, undefined])(
    'AGEN-106 refuses %s as what was seen reserved',
    async (expectedReservedUnits) => {
      expect(await schedule.close(SECOND, { expectedReservedUnits })).toMatchObject({
        status: 422,
        body: { fields: [{ path: 'expectedReservedUnits', code: 'INVALID_RESERVED' }] },
      });
      expect(await closures()).toEqual([]);
    },
  );

  it('AGEN-106 closes only when the reserved total is still the one that was seen', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(morning!, SECOND, 2);
    await reserve(afternoon!, SECOND, 3);
    await reserve(morning!, THIRD, 4);

    expect(await schedule.close(SECOND, { expectedReservedUnits: 2 })).toMatchObject({
      status: 409,
      body: { code: 'RESERVED_CHANGED', details: { reservedUnits: 5 } },
    });
    expect(await closures()).toEqual([]);

    expect((await schedule.close(SECOND, { expectedReservedUnits: 5 })).status).toBe(204);
  });

  it('AGEN-42 AGEN-43 refuses new reservations and keeps what is reserved', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, SECOND, 3);

    await schedule.close(SECOND, { expectedReservedUnits: 3 });

    await expect(reserve(id!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    expect((await schedule.readDay(SECOND)).body).toMatchObject({
      closure: { reason: null },
      windows: [{ reserved: 3, isBlocked: false }],
    });
  });

  it('AGEN-47 AGEN-64 keeps one entry, with the first reason, when closed twice', async () => {
    const answers = await Promise.all([
      schedule.close(SECOND, { reason: 'Feriado' }),
      schedule.close(SECOND, { reason: 'Feriado' }),
    ]);
    expect(answers.map(({ status }) => status)).toEqual([204, 204]);

    // What was seen reserved does not matter any more: there is nothing to confirm.
    const again = await schedule.close(SECOND, { reason: 'Folga', expectedReservedUnits: 9 });

    expect(again.status).toBe(204);
    expect(await closures()).toEqual([{ date: SECOND, reason: 'Feriado' }]);
  });

  it('AGEN-45 AGEN-64 reopens the date, except for the blocked times', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await schedule.block(SECOND, morning!);
    await schedule.close(SECOND);

    expect((await schedule.reopen(SECOND)).status).toBe(204);
    expect((await schedule.reopen(SECOND)).status).toBe(204);

    expect((await list()) as object).toMatchObject({ items: [], totalItems: 0 });
    await expect(reserve(afternoon!, SECOND)).resolves.toBeDefined();
    await expect(reserve(morning!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
  });

  it('AGEN-46 AGEN-78 refuses to close or reopen a date before today', async () => {
    for (const answer of [await schedule.close(PAST), await schedule.reopen(PAST)]) {
      expect(answer).toMatchObject({
        status: 422,
        body: { fields: [{ path: 'date', code: 'PAST_DATE' }] },
      });
    }
    expect(await closures()).toEqual([]);
  });

  it('AGEN-85 waits for a reservation in progress, and counts it', async () => {
    const [id] = await saveWeek(window());
    const closeWhileReserving = (expectedReservedUnits: number) =>
      schedule.whileHolding(
        (tx) => reservations.reserve(tx, { windowId: id!, date: SECOND, units: 1 }),
        () => schedule.close(SECOND, { expectedReservedUnits }),
      );

    // The total is compared after the reservation ends, never before.
    expect(await closeWhileReserving(0)).toMatchObject({
      status: 409,
      body: { details: { reservedUnits: 1 } },
    });
    expect(await closeWhileReserving(2)).toMatchObject({ status: 204 });

    await expect(reserve(id!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    expect((await schedule.readDay(SECOND)).body).toMatchObject({ windows: [{ reserved: 2 }] });
  });

  it('AGEN-85 closes in less than 2 seconds while 20 connections keep reserving', async () => {
    const [id] = await saveWeek(window('08:00', '12:00', { capacity: 99 }));
    // Two pools of 10 connections each, the limit of one.
    const env = loadTestEnv({ DATABASE_URL: schedule.api.database.url('florize_app') });
    const pools = [new DatabaseService(env), new DatabaseService(env)];
    let isClosed = false;
    let attempts = 0;
    const keepReserving = async (pool: DatabaseService) => {
      while (!isClosed) {
        await pool
          .withTenant(schedule.stores.a, (tx) =>
            reservations.reserve(tx, { windowId: id!, date: THIRD, units: 1 }),
          )
          .catch(() => undefined);
        attempts++;
      }
    };
    const workers = Array.from({ length: 20 }, (_, index) => keepReserving(pools[index % 2]!));
    try {
      // Opening 20 connections takes a while. The clock of the closing starts after it.
      await vi.waitFor(() => expect(attempts).toBeGreaterThan(40), { timeout: 10_000 });
      const start = performance.now();

      const answer = await schedule.close(SECOND);

      expect(answer.status).toBe(204);
      expect(performance.now() - start).toBeLessThan(2_000);
    } finally {
      isClosed = true;
      await Promise.all(workers);
      await Promise.all(pools.map((pool) => pool.onApplicationShutdown()));
    }
  });

  it('AGEN-57 keeps the closed dates of another store apart', async () => {
    await schedule.close(SECOND, { reason: 'Obra' }, schedule.ownerOfB);

    expect(await list()).toMatchObject({ items: [], totalItems: 0 });
    // The address carries only the date, so each owner reaches their own closure and no other.
    expect((await schedule.reopen(SECOND)).status).toBe(204);
    expect(await closures()).toEqual([{ date: SECOND, reason: 'Obra' }]);
  });

  it('AGEN-55 lets staff list the closed dates and refuses every change', async () => {
    await schedule.close(SECOND);

    expect(await schedule.listClosures('', schedule.staff)).toMatchObject({ status: 200 });
    for (const date of [SECOND, THIRD]) {
      for (const answer of [
        await schedule.close(date, {}, schedule.staff),
        await schedule.reopen(date, schedule.staff),
      ]) {
        expect(answer).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
      }
    }
    expect(await closures()).toEqual([{ date: SECOND, reason: null }]);
  });
});
