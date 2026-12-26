import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AreasApi } from './areas-api.js';

const ADDRESS = 'Rua das Camélias, 210';

const incomplete = (path: string) => ({
  code: 'STORE_INCOMPLETE',
  message: 'The store does not meet the publication rule',
  fields: [{ path, code: 'REQUIRED_TO_PUBLISH' }],
});

describe('turning the pickup of a store on and off', () => {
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

  const isEnabled = async () => (await areas.readStore()).isPickupEnabled;

  it('AREA-33 starts a new store with the pickup on and no address', async () => {
    const answer = await areas.pickup();

    expect(answer).toMatchObject({ status: 200 });
    expect(answer.body).toEqual({ isEnabled: true, address: null });
  });

  it('AREA-27 AREA-28 shows the saved address, and turns the pickup off and on', async () => {
    await areas.setStore({ isPublished: true });
    await areas.addArea();

    for (const state of [false, false, true, true]) {
      expect(await areas.turnPickup(state)).toMatchObject({ status: 204, text: '' });
      expect((await areas.pickup()).body).toEqual({ isEnabled: state, address: ADDRESS });
    }
  });

  it('AREA-22 reads and changes only the store of the session', async () => {
    await areas.setStore({ pickupAddress: 'Rua das Rosas, 7' }, areas.stores.b);

    await areas.turnPickup(false, areas.ownerOfB);

    expect((await areas.pickup(areas.ownerOfB)).body).toEqual({
      isEnabled: false,
      address: 'Rua das Rosas, 7',
    });
    expect((await areas.pickup()).body).toEqual({ isEnabled: true, address: null });
  });

  it('AREA-30 turns the pickup off in a store that is not published and has no area', async () => {
    expect(await areas.turnPickup(false)).toMatchObject({ status: 204 });
    expect(await isEnabled()).toBe(false);
  });

  it('AREA-68 turns the pickup on without an address in a store that is not published', async () => {
    await areas.setStore({ isPickupEnabled: false, pickupAddress: null });

    expect(await areas.turnPickup(true)).toMatchObject({ status: 204 });
    expect(await isEnabled()).toBe(true);
  });

  it('AREA-66 refuses to turn off the only way a published store has', async () => {
    await areas.setStore({ isPublished: true });
    await areas.addArea({ isActive: false });
    await areas.addArea({}, areas.stores.b);

    const answer = await areas.turnPickup(false);

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(incomplete('deliveryMethod'));
    expect(await isEnabled()).toBe(true);
  });

  it('AREA-67 refuses to turn on the pickup of a published store without an address', async () => {
    await areas.setStore({ isPickupEnabled: false, pickupAddress: null, isPublished: true });
    await areas.addArea();

    const answer = await areas.turnPickup(true);

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(incomplete('pickupAddress'));
    expect(await isEnabled()).toBe(false);
  });

  it.each([undefined, null, 'true', 1])('AREA-28 refuses the state %j', async (state) => {
    const answer = await areas.turnPickup(state);

    expect(answer).toMatchObject({
      status: 422,
      body: { fields: [{ path: 'isEnabled', code: 'REQUIRED' }] },
    });
    expect(await isEnabled()).toBe(true);
  });

  it('AREA-57 logs who switched the pickup or was refused', async () => {
    await areas.turnPickup(false);
    await areas.setStore({ isPublished: true, isPickupEnabled: true });
    await areas.turnPickup(false);

    const who = { tenantId: areas.stores.a, userId: areas.owner.userId };
    const done = await areas.api.app.waitForLog(({ msg }) => msg === 'pickup switch saved');
    const refused = await areas.api.app.waitForLog(({ msg }) => msg === 'pickup switch refused');

    for (const record of [done, refused]) {
      expect(record).toMatchObject({ ...who, correlationId: expect.any(String) });
    }
  });
});
