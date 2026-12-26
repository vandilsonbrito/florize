import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AreasApi } from './areas-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const BATEL = { name: 'Batel', cepStart: '80420000', cepEnd: '80440999', feeCents: 1800 };
const CENTRO = { name: 'Centro', cepStart: '80010000', cepEnd: '80060999', feeCents: 1500 };
const CROSSING = { name: 'Vizinha', cepStart: '80440999', cepEnd: '80450999', feeCents: 2000 };

const overlapWith = (name: string, cepStart: string, cepEnd: string) => ({
  code: 'AREA_OVERLAP',
  message: 'Conflict with the current state',
  details: { name, cepStart, cepEnd },
});
const OVERLAPS_BATEL = overlapWith('Batel', '80420000', '80440999');

describe('delivery areas of a store', () => {
  let areas: AreasApi;

  beforeAll(async () => {
    areas = await AreasApi.start();
  });

  beforeEach(async () => {
    await areas.reset();
  });

  afterAll(async () => {
    await areas?.api.stop();
  });

  /** Creates through the route, with an id of its own, and returns the id. */
  async function createArea(fields: object = BATEL): Promise<string> {
    const id = randomUUID();
    expect(await areas.create({ id, ...fields })).toMatchObject({ status: 200 });
    return id;
  }

  it('AREA-02 AREA-04 AREA-63 creates an area in the store of the session, turned on', async () => {
    const id = randomUUID();

    const answer = await areas.create({ id, ...BATEL, tenantId: areas.stores.b, isActive: false });

    expect(answer).toMatchObject({ status: 200 });
    expect(answer.body).toEqual({ id, ...BATEL, isActive: true });
    expect((await areas.read(id)).body).toEqual({ id, ...BATEL, isActive: true });
    expect(await areas.rows()).toEqual([
      { id, area: 'Batel 80420000-80440999 1800', is_active: true },
    ]);
    expect(await areas.rows(areas.stores.b)).toEqual([]);
  });

  it('AREA-47 keeps the zeros of a CEP, and reads it with a hyphen or spaces', async () => {
    const answer = await areas.create({
      id: randomUUID(),
      ...BATEL,
      cepStart: ' 01001-000 ',
      cepEnd: '01001000',
    });

    expect(answer.body).toMatchObject({ cepStart: '01001000', cepEnd: '01001000' });
  });

  it('AREA-61 AREA-62 saves a name of 60 characters, the highest fee and no fee', async () => {
    const name = 'ã'.repeat(60);

    expect(await areas.create({ id: randomUUID(), ...BATEL, name, feeCents: 99999 })).toMatchObject(
      { status: 200, body: { name, feeCents: 99999 } },
    );
    expect(await areas.create({ id: randomUUID(), ...CENTRO, feeCents: 0 })).toMatchObject({
      status: 200,
      body: { feeCents: 0 },
    });
  });

  it.each([
    ['name', 'REQUIRED', { name: '  ' }],
    ['cepStart', 'INVALID_CEP', { cepStart: '8042000' }],
    ['cepEnd', 'END_BEFORE_START', { cepEnd: '80419999' }],
    ['feeCents', 'INVALID_FEE', { feeCents: 100000 }],
  ])('AREA-04 refuses %s with %s and saves nothing', async (path, code, change) => {
    const id = await createArea(CENTRO);

    for (const answer of [
      await areas.create({ id: randomUUID(), ...BATEL, ...change }),
      await areas.update(id, { ...BATEL, ...change }),
    ]) {
      expect(answer).toMatchObject({ status: 422, body: { fields: [{ path, code }] } });
    }
    expect(await areas.rows()).toEqual([
      { id, area: 'Centro 80010000-80060999 1500', is_active: true },
    ]);
  });

  it('AREA-08 refuses a new area that crosses another, and says which one', async () => {
    await createArea();

    const answer = await areas.create({ id: randomUUID(), ...CROSSING });

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(OVERLAPS_BATEL);
    expect(await areas.rows()).toHaveLength(1);
  });

  it('AREA-08 refuses an edit that crosses another area and changes nothing', async () => {
    await createArea();
    const id = await createArea(CENTRO);
    const before = await areas.rows();

    const answer = await areas.update(id, CROSSING);

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(OVERLAPS_BATEL);
    expect(await areas.rows()).toEqual(before);
  });

  it('AREA-09 accepts exactly one of two crossing areas sent at the same time', async () => {
    for (let round = 0; round < 20; round++) {
      await areas.api.database.query('florize_migrator', 'TRUNCATE delivery_zones');

      const answers = await Promise.all([
        areas.create({ id: randomUUID(), ...BATEL }),
        areas.create({ id: randomUUID(), ...CROSSING }),
      ]);

      expect(answers.map(({ status }) => status).sort(), `round ${round}`).toEqual([200, 409]);
      expect(await areas.rows(), `round ${round}`).toHaveLength(1);
    }
  });

  it('AREA-10 accepts a range that starts right after the end of another', async () => {
    await createArea();

    await createArea({ ...CENTRO, cepStart: '80441000', cepEnd: '80450999' });
  });

  it('AREA-11 lets an area turned off cross the others, when saved or edited', async () => {
    await createArea();
    const id = await areas.addArea({ name: 'Desligada', isActive: false });

    expect(await areas.update(id, CROSSING)).toMatchObject({
      status: 200,
      body: { ...CROSSING, isActive: false },
    });
  });

  it('AREA-38 accepts the same range and the same id in two stores', async () => {
    const id = await createArea();

    const answer = await areas.create({ id, ...BATEL }, areas.ownerOfB);

    expect(answer).toMatchObject({ status: 200 });
    expect(await areas.rows(areas.stores.b)).toHaveLength(1);
  });

  it('AREA-54 keeps one area, with the data of the last sending, when the id comes again', async () => {
    const id = await createArea();

    // The new range crosses the old one of the same area, which does not count.
    const answer = await areas.create({ id, ...CROSSING });

    expect(answer).toMatchObject({ status: 200 });
    expect(answer.body).toEqual({ id, ...CROSSING, isActive: true });
    expect(await areas.rows()).toEqual([
      { id, area: 'Vizinha 80440999-80450999 2000', is_active: true },
    ]);
  });

  it('AREA-54 keeps one area after a double click', async () => {
    for (let round = 0; round < 10; round++) {
      await areas.api.database.query('florize_migrator', 'TRUNCATE delivery_zones');
      const body = { id: randomUUID(), ...BATEL };

      const answers = await Promise.all([areas.create(body), areas.create(body)]);

      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      expect(await areas.rows()).toHaveLength(1);
    }
  });

  it('AREA-75 keeps an area turned off when its data is saved', async () => {
    const id = await areas.addArea({ isActive: false });

    const answer = await areas.update(id, { ...CENTRO, isActive: true });

    expect(answer.body).toEqual({ id, ...CENTRO, isActive: false });
  });

  it('AREA-65 keeps all the data of the last of two edits', async () => {
    const id = await createArea();

    await areas.update(id, CENTRO);
    await areas.update(id, CROSSING);

    expect((await areas.read(id)).body).toEqual({ id, ...CROSSING, isActive: true });
  });

  it('AREA-01 AREA-64 lists every area in the order of registration, even after an edit', async () => {
    const batel = await createArea();
    const centro = await createArea(CENTRO);
    // By the route as well: a row added straight to the database takes the time of another clock.
    const off = await createArea({ ...CENTRO, cepStart: '80500000', cepEnd: '80500999' });
    expect(await areas.turn(off, false)).toMatchObject({ status: 204 });
    await areas.addArea({ name: 'De outra loja' }, areas.stores.b);

    await areas.update(batel, { ...BATEL, name: 'Zona nova' });
    const answer = await areas.list();

    expect(answer).toMatchObject({ status: 200, body: { page: 1, totalItems: 3 } });
    expect((answer.body as { items: { id: string }[] }).items.map(({ id }) => id)).toEqual([
      batel,
      centro,
      off,
    ]);
  });

  it('AREA-56 gives at most 100 areas in one answer', async () => {
    for (let cep = 0; cep <= 100; cep++) await areas.addArea({ cepStart: cep, cepEnd: cep });

    const first = (await areas.list('?pageSize=500')).body as { items: { cepStart: string }[] };
    const second = (await areas.list('?pageSize=100&page=2')).body as typeof first;

    expect(first).toMatchObject({ pageSize: 100, totalItems: 101 });
    expect(first.items).toHaveLength(100);
    expect(second.items).toMatchObject([{ cepStart: '00000100' }]);
  });

  it('AREA-37 answers 404 for the area of another store, like for none, and changes nothing', async () => {
    const id = await areas.addArea({}, areas.stores.b);
    const before = await areas.rows(areas.stores.b);

    for (const target of [id, randomUUID(), 'abc']) {
      for (const answer of [await areas.read(target), await areas.update(target, CENTRO)]) {
        expect(answer).toMatchObject({ status: 404 });
        expect(answer.body).toEqual(NOT_FOUND);
      }
    }
    expect(await areas.rows(areas.stores.b)).toEqual(before);
    expect(await areas.rows()).toEqual([]);
  });

  it.each([
    ['AREA-35', 'staff', 403],
    ['AREA-36', 'nobody signed in', 401],
  ])('%s answers %s with %i on every route', async (_id, who, status) => {
    const id = await areas.addArea();
    const person = who === 'staff' ? areas.staff : null;
    const before = await areas.rows();

    for (const answer of [
      await areas.list('', person),
      await areas.read(id, person),
      await areas.read(randomUUID(), person),
      await areas.create({ id: randomUUID(), ...CENTRO }, person),
      await areas.update(id, CENTRO, person),
    ]) {
      expect(answer.status).toBe(status);
    }
    expect(await areas.rows()).toEqual(before);
  });

  it('AREA-57 logs who saved or was refused, without what was sent', async () => {
    const id = await createArea();
    await areas.create({ id: randomUUID(), ...CROSSING });
    await areas.update(id, CENTRO);

    const ids = { tenantId: areas.stores.a, userId: areas.owner.userId };
    for (const msg of ['area creation saved', 'area creation refused', 'area update saved']) {
      expect(await areas.api.app.waitForLog((record) => record.msg === msg)).toMatchObject({
        ...ids,
        correlationId: expect.any(String),
      });
    }
    expect(areas.api.app.rawLogs()).not.toContain('Vizinha');
  });
});
