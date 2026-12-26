import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reservations } from '../src/scheduling/index.js';
import { WeekRepository } from '../src/scheduling/infrastructure/week.repository.js';
import type { Person } from './store-api.js';
import { ScheduleApi, window } from './schedule-api.js';

// The clock is at 12h of a Saturday. SECOND is the next one.
const SECOND = '2027-01-09';
const NOON = new Date('2027-01-02T15:00:00.000Z');
const UNKNOWN_ID = '01999999-9999-7999-8999-999999999999';
const REASON = 'Cirurgia da Marina';

describe('access, races and records of the schedule', () => {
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

  const reserve = (windowId: string, date = SECOND, units = 1) =>
    schedule.api.service.withTenant(schedule.stores.a, (tx) =>
      reservations.reserve(tx, { windowId, date, units }),
    );

  /** Everything the schedule keeps, of both stores. */
  const everything = () =>
    Promise.all(
      ['schedule_windows', 'capacity_slots', 'schedule_closures'].map((table) =>
        schedule.api.database.queryAsSuperuser(`SELECT * FROM ${table} ORDER BY 1, 2, 3`),
      ),
    );

  const reads = (person: Person | null) => [
    schedule.readWeek(person),
    schedule.readDay(SECOND, person),
    schedule.listBlocks('', person),
    schedule.listClosures('', person),
  ];

  const writes = (person: Person | null, windowId: string) => [
    schedule.saveWeek([], {}, person),
    schedule.adjust(SECOND, windowId, { capacity: 5 }, person),
    schedule.block(SECOND, windowId, person),
    schedule.unblock(SECOND, windowId, person),
    schedule.close(SECOND, {}, person),
    schedule.reopen(SECOND, person),
  ];

  it('AGEN-56 answers 401 to every route without a session', async () => {
    const [id] = await saveWeek(window());
    const before = await everything();

    for (const answer of await Promise.all([...reads(null), ...writes(null, id!)])) {
      expect(answer).toMatchObject({ status: 401, body: { code: 'UNAUTHENTICATED' } });
    }
    expect(await everything()).toEqual(before);
  });

  it('AGEN-82 answers 403 to every route after the membership is revoked', async () => {
    const [id] = await saveWeek(window());
    const before = await everything();
    await schedule.api.changeMembership(schedule.owner, 'revoked_at = now()');

    for (const answer of await Promise.all([
      ...reads(schedule.owner),
      ...writes(schedule.owner, id!),
    ])) {
      expect(answer).toMatchObject({ status: 403, body: { code: 'NO_ACTIVE_STORE' } });
    }
    expect(await everything()).toEqual(before);
  });

  it('AGEN-55 lets staff read and answers 403 to every change, existing or not', async () => {
    const [id] = await saveWeek(window());
    const before = await everything();

    for (const answer of await Promise.all(reads(schedule.staff))) {
      expect(answer.status).toBe(200);
    }
    for (const windowId of [id!, UNKNOWN_ID]) {
      for (const answer of await Promise.all(writes(schedule.staff, windowId))) {
        expect(answer).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
      }
    }
    expect(await everything()).toEqual(before);
  });

  it('AGEN-57 AGEN-100 answers 404 to the time of another store and shows none of it', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!);
    await schedule.block(SECOND, id!);
    await schedule.close('2027-01-16', { reason: REASON });
    const before = await everything();

    for (const answer of [
      await schedule.adjust(SECOND, id!, { capacity: 5 }, schedule.ownerOfB),
      await schedule.block(SECOND, id!, schedule.ownerOfB),
      await schedule.unblock(SECOND, id!, schedule.ownerOfB),
    ]) {
      expect(answer).toMatchObject({ status: 404, body: { code: 'NOT_FOUND' } });
    }
    const [week, day, blocks, closures] = await Promise.all(reads(schedule.ownerOfB));
    expect(week!.body).toMatchObject({ windows: [] });
    expect(day!.body).toMatchObject({ windows: [], closure: null });
    expect(blocks!.body).toMatchObject({ items: [], totalItems: 0 });
    expect(closures!.body).toMatchObject({ items: [], totalItems: 0 });
    expect(await everything()).toEqual(before);
  });

  it('AGEN-51 keeps what is reserved inside a notice that grew', async () => {
    const [id] = await saveWeek(window('14:00', '18:00'));
    await reserve(id!, '2027-01-02', 4);
    const [, records] = await everything();

    await schedule.saveWeek([window('14:00', '18:00')], { minLeadHours: 24 });

    expect((await everything())[1]).toEqual(records);
  });

  it('AGEN-86 keeps the record of a reservation that came before the removal of the time', async () => {
    const [id] = await saveWeek(window());

    const answer = await schedule.whileHolding(
      (tx) => reservations.reserve(tx, { windowId: id!, date: SECOND, units: 1 }),
      () => schedule.saveWeek([]),
    );

    expect(answer).toMatchObject({ status: 200, body: { unchangedDates: [SECOND] } });
    expect((await schedule.readDay(SECOND)).body).toMatchObject({
      windows: [{ id, startsAt: '08:00', endsAt: '12:00', capacity: 10, reserved: 1 }],
    });
  });

  it('AGEN-86 creates no record of a time whose removal came before the reservation', async () => {
    const [id] = await saveWeek(window());
    const weeks = schedule.api.app.app.get(WeekRepository);

    // The first work is what a save does, held before the end of its transaction.
    const reservation = await schedule.whileHolding(
      async (tx) => {
        await weeks.lockSchedule(tx);
        await weeks.replace(tx, []);
      },
      () =>
        reserve(id!).then(
          () => 'accepted',
          (error: { code: string }) => error.code,
        ),
    );

    expect(reservation).toBe('SLOT_UNAVAILABLE');
    expect((await everything())[1]).toEqual([]);
  });

  /** The records of the schedule that name an action, without what changes on every run. */
  const actionLogs = () =>
    schedule.api.app
      .logs()
      .filter(({ msg }) => / (saved|refused)$/.test(String(msg)))
      .map(({ level, msg, tenantId, userId, correlationId }) => ({
        level,
        msg,
        tenantId,
        userId,
        hasCorrelationId: typeof correlationId === 'string',
      }));

  const record = (msg: string, person = schedule.owner) => ({
    level: msg.endsWith('saved') ? 'info' : 'warn',
    msg,
    tenantId: schedule.stores.a,
    userId: person.userId,
    hasCorrelationId: true,
  });

  it('AGEN-66 records every change that was saved, without the reason of a closed date', async () => {
    const [id] = await saveWeek(window());
    await schedule.adjust(SECOND, id!, { capacity: 5 });
    await schedule.block(SECOND, id!);
    await schedule.unblock(SECOND, id!);
    await schedule.close(SECOND, { reason: REASON });
    await schedule.reopen(SECOND);
    await Promise.all(reads(schedule.owner));

    expect(actionLogs()).toEqual(
      [
        'schedule week saved',
        'date capacity saved',
        'time block saved',
        'time release saved',
        'date closing saved',
        'date reopening saved',
      ].map((msg) => record(msg)),
    );
    expect(JSON.stringify(schedule.api.app.logs())).not.toContain(REASON);
  });

  it('AGEN-66 records every change that was refused, without the reason of a closed date', async () => {
    await saveWeek();
    schedule.api.app.clearLogs();

    await schedule.saveWeek([window('12:00', '08:00')]);
    await schedule.adjust(SECOND, UNKNOWN_ID, { capacity: 5 });
    await schedule.block(SECOND, UNKNOWN_ID);
    await schedule.unblock(SECOND, 'not-an-id');
    await schedule.close(SECOND, { reason: REASON, expectedReservedUnits: 3 });
    await schedule.close(SECOND, { reason: REASON.repeat(9) });
    await schedule.reopen('2026-12-26');

    expect(actionLogs()).toEqual(
      [
        'schedule week refused',
        'date capacity refused',
        'time block refused',
        'time release refused',
        'date closing refused',
        'date closing refused',
        'date reopening refused',
      ].map((msg) => record(msg)),
    );
    expect(JSON.stringify(schedule.api.app.logs())).not.toContain(REASON);
  });

  it('AGEN-66 records the change that was refused to staff', async () => {
    await schedule.close(SECOND, { reason: REASON }, schedule.staff);

    expect(actionLogs()).toEqual([record('date closing refused', schedule.staff)]);
    expect(JSON.stringify(schedule.api.app.logs())).not.toContain(REASON);
  });
});
