import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SATURDAY, ScheduleApi, window, type Week } from './schedule-api.js';

const FRIDAY = 5;

describe('standard week of a store', () => {
  let schedule: ScheduleApi;

  beforeAll(async () => {
    schedule = await ScheduleApi.start();
  });

  beforeEach(() => schedule.reset());

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await schedule?.api.stop();
  });

  const week = async () => (await schedule.readWeek()).body as Week;

  const expectWeek = async (windows: unknown[], minLeadHours = 2) =>
    expect(await week()).toMatchObject({ minLeadHours, windows });

  it('AGEN-49 starts with no time and with 2 hours of notice', async () => {
    const answer = await schedule.readWeek();

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ minLeadHours: 2, windows: [] });
  });

  it('AGEN-05 saves a time in each weekday chosen and returns the week', async () => {
    const windows = [window('08:00', '12:00', { weekday: FRIDAY }), window()];

    const answer = await schedule.saveWeek(windows);

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ minLeadHours: 2, windows });
    await expectWeek(windows);
  });

  it('AGEN-06 changes the places of a time, which stays the same record', async () => {
    await schedule.saveWeek([window()]);
    const [before] = await schedule.rows();

    await schedule.saveWeek([window('08:00', '12:00', { capacity: 4 })]);

    expect(await schedule.rows()).toEqual([
      { id: before!.id, time: '6 08:00-12:00 4', is_active: true },
    ]);
  });

  it('AGEN-07 takes a removed time out of the week, and keeps the others', async () => {
    const friday = window('08:00', '12:00', { weekday: FRIDAY });
    await schedule.saveWeek([friday, window()]);

    await schedule.saveWeek([friday]);

    await expectWeek([friday]);
    expect(await schedule.rows()).toMatchObject([{ is_active: true }, { is_active: false }]);
  });

  it('AGEN-69 saves an edited time as the new one, and turns off the old one', async () => {
    await schedule.saveWeek([window()]);

    await schedule.saveWeek([window('09:00', '12:00')]);

    await expectWeek([window('09:00', '12:00')]);
    expect(await schedule.rows()).toMatchObject([
      { time: '6 08:00-12:00 10', is_active: false },
      { time: '6 09:00-12:00 10', is_active: true },
    ]);
  });

  it('AGEN-95 brings back the same record for the same day, start and end', async () => {
    await schedule.saveWeek([window()]);
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const [first] = await schedule.rows();
    const ofB = await schedule.rows(schedule.stores.b);
    await schedule.saveWeek([]);

    await schedule.saveWeek([window('08:00', '12:00', { capacity: 3 })]);

    expect(await schedule.rows()).toEqual([
      { id: first!.id, time: '6 08:00-12:00 3', is_active: true },
    ]);
    expect(await schedule.rows(schedule.stores.b)).toEqual(ofB);
  });

  it('AGEN-64 creates nothing more when the same week is saved twice', async () => {
    const windows = [window(), window('14:00', '18:00')];
    await schedule.saveWeek(windows);
    const rows = await schedule.rows();

    const answer = await schedule.saveWeek(windows);

    expect(answer.status).toBe(200);
    expect(await schedule.rows()).toEqual(rows);
  });

  it('AGEN-09 refuses the whole week when two times of a weekday cross', async () => {
    await schedule.saveWeek([window()]);

    const answer = await schedule.saveWeek(
      [window('14:00', '16:00'), window('08:00', '12:00'), window('10:00', '14:00')],
      { minLeadHours: 4 },
    );

    expect(answer).toMatchObject({
      status: 422,
      body: {
        code: 'VALIDATION_FAILED',
        fields: [
          { path: 'windows.1', code: 'WINDOWS_OVERLAP' },
          { path: 'windows.2', code: 'WINDOWS_OVERLAP' },
        ],
      },
    });
    await expectWeek([window()]);
  });

  it.each([
    ['AGEN-10', [window('08:00', '10:00'), window('10:00', '12:00')]],
    ['AGEN-11', [window('08:00', '12:00', { weekday: FRIDAY }), window('10:00', '14:00')]],
    ['AGEN-91', [window('08:30', '10:15')]],
  ])('%s accepts these times', async (_id, windows) => {
    const answer = await schedule.saveWeek(windows);

    expect(answer.status).toBe(200);
    await expectWeek(windows);
  });

  it.each([
    ['AGEN-12', { endsAt: '08:00' }, 'endsAt', 'END_NOT_AFTER_START'],
    ['AGEN-12', { endsAt: '07:00' }, 'endsAt', 'END_NOT_AFTER_START'],
    ['AGEN-89', { endsAt: '00:00' }, 'endsAt', 'END_NOT_AFTER_START'],
    ['AGEN-91', { startsAt: '8h' }, 'startsAt', 'INVALID_TIME'],
    ['AGEN-91', { endsAt: '24:00' }, 'endsAt', 'INVALID_TIME'],
    ['AGEN-13', { capacity: 0 }, 'capacity', 'INVALID_CAPACITY'],
    ['AGEN-13', { capacity: 100 }, 'capacity', 'INVALID_CAPACITY'],
    ['AGEN-13', { capacity: 2.5 }, 'capacity', 'INVALID_CAPACITY'],
    ['AGEN-13', { capacity: '10' }, 'capacity', 'INVALID_CAPACITY'],
    ['AGEN-05', { weekday: 7 }, 'weekday', 'INVALID_WEEKDAY'],
  ])('%s refuses %o and says which field', async (_id, changes, field, code) => {
    const answer = await schedule.saveWeek([{ ...window(), ...changes }]);

    expect(answer).toMatchObject({
      status: 422,
      body: { fields: [{ path: `windows.0.${field}`, code }] },
    });
    await expectWeek([]);
  });

  it('AGEN-13 accepts 1 and 99 places', async () => {
    const windows = [
      window('08:00', '10:00', { capacity: 1 }),
      window('10:00', '12:00', { capacity: 99 }),
    ];

    expect((await schedule.saveWeek(windows)).status).toBe(200);
  });

  it('AGEN-05 refuses more than 168 times', async () => {
    const answer = await schedule.saveWeek(Array.from({ length: 169 }, () => window()));

    expect(answer).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'windows', code: 'TOO_MANY' }] },
    });
  });

  it('AGEN-21 swaps one time for two inside it in a single save', async () => {
    await schedule.saveWeek([window()]);
    const halves = [window('08:00', '10:00'), window('10:00', '12:00')];

    const answer = await schedule.saveWeek(halves);

    expect(answer.status).toBe(200);
    await expectWeek(halves);

    // And back again, to a time that the store once had.
    expect((await schedule.saveWeek([window()])).status).toBe(200);
    await expectWeek([window()]);
  });

  it('AGEN-50 saves the notice chosen', async () => {
    for (const minLeadHours of [4, 24, 2]) {
      const answer = await schedule.saveWeek([], { minLeadHours });

      expect(answer.body).toMatchObject({ minLeadHours });
      await expectWeek([], minLeadHours);
    }
  });

  it('AGEN-52 refuses another notice and keeps the one before', async () => {
    await schedule.saveWeek([], { minLeadHours: 4 });

    for (const minLeadHours of [0, 1, 48, '4']) {
      const answer = await schedule.saveWeek([window()], { minLeadHours });

      expect(answer).toMatchObject({
        status: 422,
        body: { fields: [{ path: 'minLeadHours', code: 'INVALID_LEAD_TIME' }] },
      });
    }
    await expectWeek([], 4);
  });

  it('AGEN-93 saves neither the week nor the notice of a refused request', async () => {
    const answer = await schedule.saveWeek([window(), window()], { minLeadHours: 24 });

    expect(answer.status).toBe(422);
    await expectWeek([], 2);
  });

  it('AGEN-15 keeps the whole week of before when saving fails halfway', async () => {
    await schedule.saveWeek([window()]);
    const rows = await schedule.rows();
    // The write of the new times fails, after the old ones were turned off.
    await schedule.api.database.query(
      'florize_migrator',
      'ALTER TABLE schedule_windows ADD CONSTRAINT test_refusal CHECK (capacity_units <> 7)',
    );

    const answer = await schedule.saveWeek([window('14:00', '18:00', { capacity: 7 })], {
      minLeadHours: 24,
    });

    expect(answer.status).toBe(500);
    expect(await schedule.rows()).toEqual(rows);
    await expectWeek([window()], 2);
    await schedule.api.database.query(
      'florize_migrator',
      'ALTER TABLE schedule_windows DROP CONSTRAINT test_refusal',
    );
  });

  it('AGEN-92 ends with one of the two weeks, whole, when two are saved at once', async () => {
    const one = [window('08:00', '12:00'), window('14:00', '18:00')];
    const other = [window('09:00', '11:00'), window('11:00', '15:00')];

    for (let round = 0; round < 10; round += 1) {
      const answers = await Promise.all([schedule.saveWeek(one), schedule.saveWeek(other)]);

      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      const { windows } = await week();
      expect([one, other]).toContainEqual(windows);
    }
  });

  it('AGEN-59 keeps the same local hours when the time zone of the store changes', async () => {
    await schedule.saveWeek([window('08:00', '10:00')]);

    await schedule.api.database.query(
      'florize_migrator',
      `UPDATE tenants SET timezone = 'America/Manaus' WHERE id = $1`,
      [schedule.stores.a],
    );

    await expectWeek([window('08:00', '10:00')]);
  });

  it('AGEN-05 tells which day is today where the store is', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-07T02:00:00Z') });
    await schedule.reset();

    expect(await week()).toMatchObject({ today: '2027-05-06' });
  });

  it('AGEN-53 lets staff read the week', async () => {
    await schedule.saveWeek([window()]);

    const answer = await schedule.readWeek(schedule.staff);

    expect(answer).toMatchObject({ status: 200, body: { windows: [window()] } });
  });

  it('AGEN-55 answers 403 to staff who saves, and changes nothing', async () => {
    const answer = await schedule.saveWeek([window()], { minLeadHours: 4 }, schedule.staff);

    expect(answer).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
    await expectWeek([]);
  });

  it('AGEN-56 answers 401 without a session', async () => {
    for (const answer of [await schedule.readWeek(null), await schedule.saveWeek([], {}, null)]) {
      expect(answer).toMatchObject({ status: 401, body: { code: 'UNAUTHENTICATED' } });
    }
  });

  it('AGEN-82 answers 403 to a revoked membership and gives nothing', async () => {
    await schedule.saveWeek([window()]);
    await schedule.api.changeMembership(schedule.owner, 'revoked_at = now()');

    for (const answer of [await schedule.readWeek(), await schedule.saveWeek([])]) {
      expect(answer).toMatchObject({ status: 403, body: { code: 'NO_ACTIVE_STORE' } });
      expect(answer.text).not.toContain('08:00');
    }
    expect(await schedule.rows()).toMatchObject([{ is_active: true }]);
  });

  it('AGEN-57 keeps the week of each store apart, whatever the request says', async () => {
    await schedule.saveWeek([window()], {}, schedule.ownerOfB);
    const ofB = await schedule.rows(schedule.stores.b);

    await schedule.saveWeek([window('14:00', '18:00', { weekday: SATURDAY })], {
      tenantId: schedule.stores.b,
      minLeadHours: 24,
    });

    expect(await schedule.rows(schedule.stores.b)).toEqual(ofB);
    expect((await schedule.readWeek(schedule.ownerOfB)).body).toMatchObject({
      minLeadHours: 2,
      windows: [window()],
    });
    await expectWeek([window('14:00', '18:00')], 24);
  });
});
