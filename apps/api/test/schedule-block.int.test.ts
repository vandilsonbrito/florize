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
const UNAVAILABLE = { code: 'SLOT_UNAVAILABLE' };

describe('blocking a time of a date', () => {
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

  const records = () =>
    schedule.api.database.queryAsSuperuser(
      `SELECT window_id, slot_date::text, capacity_units, reserved_units, is_blocked
       FROM capacity_slots ORDER BY slot_date, starts_at`,
    );

  it('AGEN-35 AGEN-16 blocks only that time in that date, and keeps a record of it', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));

    const answer = await schedule.block(SECOND, morning!);

    expect(answer).toMatchObject({
      status: 200,
      body: {
        date: SECOND,
        windows: [
          { id: morning, isBlocked: true, followsWeek: false, capacity: 10, reserved: 0 },
          { id: afternoon, isBlocked: false, followsWeek: true },
        ],
      },
    });
    expect(await records()).toMatchObject([{ window_id: morning, is_blocked: true }]);
    await expect(reserve(morning!, THIRD)).resolves.toBeDefined();
    await expect(reserve(afternoon!, SECOND)).resolves.toBeDefined();
  });

  it('AGEN-58 keeps in the list a date that is still today where the store is', async () => {
    const [id] = await saveWeek(window());
    await schedule.block(TODAY, id!);

    // Already the 3rd in UTC, and still the 2nd in São Paulo.
    vi.setSystemTime(new Date('2027-01-03T02:00:00Z'));
    expect((await schedule.listBlocks()).body).toMatchObject({
      items: [{ date: TODAY }],
      totalItems: 1,
    });

    vi.setSystemTime(new Date('2027-01-03T03:00:00Z'));
    expect((await schedule.listBlocks()).body).toMatchObject({ items: [], totalItems: 0 });
  });

  it('AGEN-36 AGEN-37 refuses a new reservation and keeps what is reserved', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, SECOND, 9);

    expect(await schedule.block(SECOND, id!)).toMatchObject({ status: 200 });

    await expect(reserve(id!, SECOND)).rejects.toMatchObject(UNAVAILABLE);
    expect(await records()).toMatchObject([{ reserved_units: 9, is_blocked: true }]);
  });

  it('AGEN-39 AGEN-105 accepts reservations again up to the places of the record', async () => {
    const [id] = await saveWeek(window('08:00', '12:00', { capacity: 4 }));
    await schedule.block(SECOND, id!);
    await saveWeek(window('08:00', '12:00', { capacity: 20 }));

    const answer = await schedule.unblock(SECOND, id!);

    expect(answer).toMatchObject({
      status: 200,
      body: { windows: [{ isBlocked: false, followsWeek: false, capacity: 4 }] },
    });
    expect(await records()).toMatchObject([{ capacity_units: 4, is_blocked: false }]);
    expect((await schedule.listBlocks()).body).toMatchObject({ items: [], totalItems: 0 });
    await expect(reserve(id!, SECOND, 5)).rejects.toMatchObject({ code: 'SLOT_FULL' });
    await expect(reserve(id!, SECOND, 4)).resolves.toBeDefined();
  });

  it('AGEN-64 answers success to a repeated block or release, and changes nothing', async () => {
    const [id] = await saveWeek(window());
    await reserve(id!, SECOND, 2);

    await schedule.block(SECOND, id!);
    const blocked = await records();
    expect(await schedule.block(SECOND, id!)).toMatchObject({ status: 200 });
    expect(await records()).toEqual(blocked);

    await schedule.unblock(SECOND, id!);
    const released = await records();
    expect(await schedule.unblock(SECOND, id!)).toMatchObject({ status: 200 });
    expect(await records()).toEqual(released);
  });

  it('AGEN-64 releases a time without a record, and creates none', async () => {
    const [id] = await saveWeek(window());

    expect(await schedule.unblock(SECOND, id!)).toMatchObject({
      status: 200,
      body: { windows: [{ id, isBlocked: false, followsWeek: true }] },
    });
    expect(await records()).toEqual([]);
  });

  it('AGEN-38 lists the blocks from today on, by date and start, with what is reserved', async () => {
    const [morning, afternoon] = await saveWeek(window(), window('14:00', '18:00'));
    await reserve(afternoon!, SECOND, 9);
    await schedule.block(THIRD, morning!);
    await schedule.block(SECOND, afternoon!);
    await schedule.block(SECOND, morning!);
    await schedule.block(TODAY, afternoon!);
    // A date that already ended: only the clock can put a block there.
    vi.setSystemTime(new Date('2026-12-26T12:00:00Z'));
    await schedule.block(PAST, morning!);
    vi.setSystemTime(NOON);

    const item = (date: string, windowId: string, reserved = 0) => ({
      date,
      windowId,
      startsAt: windowId === morning ? '08:00' : '14:00',
      endsAt: windowId === morning ? '12:00' : '18:00',
      reserved,
    });
    expect((await schedule.listBlocks()).body).toEqual({
      items: [
        item(TODAY, afternoon!),
        item(SECOND, morning!),
        item(SECOND, afternoon!, 9),
        item(THIRD, morning!),
      ],
      page: 1,
      pageSize: 20,
      totalItems: 4,
    });
    expect((await schedule.listBlocks('?page=2&pageSize=3')).body).toEqual({
      items: [item(THIRD, morning!)],
      page: 2,
      pageSize: 3,
      totalItems: 4,
    });
    expect(await schedule.listBlocks('?page=0')).toMatchObject({ status: 422 });
  });

  it('AGEN-40 refuses the reservation that comes after the block, in 20 disputes', async () => {
    const [id] = await saveWeek(window());
    await schedule.api.database.queryAsSuperuser(
      'UPDATE tenants SET max_advance_days = 365 WHERE id = $1',
      [schedule.stores.a],
    );
    for (let week = 1; week <= 20; week++) {
      const date = new Date(Date.UTC(2027, 0, 2 + 7 * week)).toISOString().slice(0, 10);

      const [block, reservation] = await Promise.all([
        schedule.block(date, id!),
        reserve(id!, date).then(
          () => 1,
          () => 0,
        ),
      ]);

      expect(block.status, date).toBe(200);
      expect(block.body, date).toMatchObject({ windows: [{ reserved: reservation }] });
    }
  });

  it('AGEN-40 waits for a reservation in progress, which stays', async () => {
    const [id] = await saveWeek(window());

    const answer = await schedule.whileHolding(
      (tx) => reservations.reserve(tx, { windowId: id!, date: SECOND, units: 3 }),
      () => schedule.block(SECOND, id!),
    );

    expect(answer).toMatchObject({
      status: 200,
      body: { windows: [{ reserved: 3, isBlocked: true }] },
    });
  });

  it('AGEN-65 AGEN-20 answers 404 to a time that the date does not offer', async () => {
    const [old] = await saveWeek(window());
    await reserve(old!, SECOND);
    const [hidden] = await saveWeek(window('08:00', '10:00'));
    const before = await records();

    for (const [date, windowId] of [
      [SECOND, hidden!],
      [SUNDAY, hidden!],
      [SECOND, UNKNOWN_ID],
      [SECOND, 'not-an-id'],
    ] as const) {
      for (const answer of [
        await schedule.block(date, windowId),
        await schedule.unblock(date, windowId),
      ]) {
        expect(answer, `${date} ${windowId}`).toMatchObject({
          status: 404,
          body: { code: 'NOT_FOUND' },
        });
      }
    }
    expect(await records()).toEqual(before);
  });

  it('AGEN-78 refuses to block or release a date before today', async () => {
    const [id] = await saveWeek(window());

    for (const answer of [await schedule.block(PAST, id!), await schedule.unblock(PAST, id!)]) {
      expect(answer).toMatchObject({
        status: 422,
        body: { fields: [{ path: 'date', code: 'PAST_DATE' }] },
      });
    }
    expect(await records()).toEqual([]);
  });

  it('AGEN-57 keeps the blocks of another store apart', async () => {
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const [ofB] = await schedule.rows(schedule.stores.b);
    await schedule.block(SECOND, ofB!.id, schedule.ownerOfB);
    const before = await records();

    expect(await schedule.block(THIRD, ofB!.id)).toMatchObject({ status: 404 });
    expect(await schedule.unblock(SECOND, ofB!.id)).toMatchObject({ status: 404 });
    expect((await schedule.listBlocks()).body).toMatchObject({ items: [], totalItems: 0 });
    expect(await records()).toEqual(before);
  });

  it('AGEN-55 lets staff read the blocks and refuses every change the same way', async () => {
    const [id] = await saveWeek(window());

    expect(await schedule.listBlocks('', schedule.staff)).toMatchObject({ status: 200 });
    for (const windowId of [id!, UNKNOWN_ID]) {
      for (const answer of [
        await schedule.block(SECOND, windowId, schedule.staff),
        await schedule.unblock(SECOND, windowId, schedule.staff),
      ]) {
        expect(answer).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
      }
    }
    expect(await records()).toEqual([]);
  });
});
