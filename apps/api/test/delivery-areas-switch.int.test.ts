import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AreasApi } from './areas-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const WITHOUT_DELIVERY_METHOD = {
  code: 'STORE_INCOMPLETE',
  message: 'The store does not meet the publication rule',
  fields: [{ path: 'deliveryMethod', code: 'REQUIRED_TO_PUBLISH' }],
};
const CENTRO = { name: 'Centro', cepStart: 80010000, cepEnd: 80060999 };

describe('turning a delivery area on and off', () => {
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

  /** Store A published, delivering only. */
  async function publishDeliveryOnly(): Promise<void> {
    await areas.setStore({ isPickupEnabled: false, isPublished: true });
  }

  const statesOf = async () => (await areas.rows()).map(({ is_active }) => is_active);

  it('AREA-06 AREA-07 turns an area off and on again, and accepts the same state twice', async () => {
    const id = await areas.addArea();

    for (const isActive of [false, false, true, true]) {
      expect(await areas.turn(id, isActive)).toMatchObject({ status: 204, text: '' });
      expect((await areas.read(id)).body).toMatchObject({ isActive });
    }
  });

  it.each(['another area on', 'the pickup on'])(
    'AREA-06 turns an area of a published store off when it has %s',
    async (other) => {
      const id = await areas.addArea();
      if (other === 'another area on') {
        await areas.addArea(CENTRO);
        await publishDeliveryOnly();
      } else {
        await areas.setStore({ isPublished: true });
      }

      expect(await areas.turn(id, false)).toMatchObject({ status: 204 });
    },
  );

  it('AREA-30 turns every area of a store that is not published off', async () => {
    const id = await areas.addArea();
    await areas.setStore({ isPickupEnabled: false });

    expect(await areas.turn(id, false)).toMatchObject({ status: 204 });
    expect(await statesOf()).toEqual([false]);
  });

  it('AREA-59 refuses to turn off the last way a published store has, and changes nothing', async () => {
    const id = await areas.addArea();
    await areas.addArea({ ...CENTRO, isActive: false });
    await areas.addArea({}, areas.stores.b);
    await publishDeliveryOnly();

    const answer = await areas.turn(id, false);

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(WITHOUT_DELIVERY_METHOD);
    expect(await statesOf()).toEqual([true, false]);
    expect(await areas.readStore()).toMatchObject({ isPublished: true });
  });

  it('AREA-59 keeps one area on when the last two are turned off at the same time', async () => {
    const ids = [await areas.addArea(), await areas.addArea(CENTRO)];
    await publishDeliveryOnly();

    const answers = await Promise.all(ids.map((id) => areas.turn(id, false)));

    expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
    expect((await statesOf()).sort()).toEqual([false, true]);
  });

  it('AREA-71 refuses to turn off the last area while the store is being published', async () => {
    const id = await areas.addArea();
    await areas.setStore({ isPickupEnabled: false });

    const answer = await areas.whileHolding(
      async (tx) => {
        await areas.lockStore(tx);
        await tx.client.tenant.update({ where: { id: tx.tenantId }, data: { isPublished: true } });
      },
      () => areas.turn(id, false),
    );

    expect(answer.body).toEqual(WITHOUT_DELIVERY_METHOD);
    expect(await statesOf()).toEqual([true]);
  });

  it('AREA-08 refuses to turn on a range that now crosses another, and says which one', async () => {
    const id = await areas.addArea({ name: 'Antiga', isActive: false });
    await areas.addArea({ name: 'Nova', cepStart: 80440999, cepEnd: 80450999 });

    const answer = await areas.turn(id, true);

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual({
      code: 'AREA_OVERLAP',
      message: 'Conflict with the current state',
      details: { name: 'Nova', cepStart: '80440999', cepEnd: '80450999' },
    });
    expect(await statesOf()).toEqual([false, true]);
  });

  it.each([undefined, null, 'true', 1])('AREA-06 refuses the state %j', async (state) => {
    const id = await areas.addArea();

    expect(await areas.turn(id, state)).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'isActive', code: 'REQUIRED' }] },
    });
    expect(await statesOf()).toEqual([true]);
  });

  it('AREA-37 answers 404 for the area of another store, like for none', async () => {
    const id = await areas.addArea({}, areas.stores.b);

    for (const target of [id, randomUUID(), 'abc']) {
      for (const state of [false, true]) {
        const answer = await areas.turn(target, state);
        expect(answer).toMatchObject({ status: 404 });
        expect(answer.body).toEqual(NOT_FOUND);
      }
    }
    expect(await areas.rows(areas.stores.b)).toMatchObject([{ is_active: true }]);
  });

  it.each([
    ['AREA-35', 'staff', 403],
    ['AREA-36', 'nobody signed in', 401],
  ])('%s answers %s with %i and changes nothing', async (_id, who, status) => {
    const id = await areas.addArea();
    const person = who === 'staff' ? areas.staff : null;

    for (const target of [id, randomUUID()]) {
      expect(await areas.turn(target, false, person)).toMatchObject({ status });
    }
    expect(await statesOf()).toEqual([true]);
  });

  it('AREA-57 logs who switched an area or was refused', async () => {
    const id = await areas.addArea();
    await areas.turn(id, false);
    await areas.turn(randomUUID(), false);

    const ids = { tenantId: areas.stores.a, userId: areas.owner.userId };
    for (const msg of ['area switch saved', 'area switch refused']) {
      expect(await areas.api.app.waitForLog((record) => record.msg === msg)).toMatchObject(ids);
    }
  });
});
