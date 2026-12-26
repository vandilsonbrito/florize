import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AreasApi } from './areas-api.js';

const WITHOUT_DELIVERY_METHOD = {
  code: 'STORE_INCOMPLETE',
  message: 'The store does not meet the publication rule',
  fields: [{ path: 'deliveryMethod', code: 'REQUIRED_TO_PUBLISH' }],
};
const SETTINGS = {
  name: 'Loja A',
  slug: 'loja-a',
  phone: '41900000210',
  pickupAddress: null,
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};

describe('delivery areas in the publication rule', () => {
  let areas: AreasApi;

  beforeAll(async () => {
    areas = await AreasApi.start();
  });

  beforeEach(async () => {
    await areas.reset();
    await areas.setStore({ isPickupEnabled: false, pickupAddress: null });
  });

  afterAll(async () => {
    await areas?.api.stop();
  });

  it('AREA-30 publishes a store that only delivers', async () => {
    await areas.addArea();

    expect(await areas.publish()).toMatchObject({ status: 204 });
    expect(await areas.readStore()).toMatchObject({ isPublished: true });
  });

  it('AREA-30 saves the settings of a published store that only delivers', async () => {
    await areas.addArea();
    await areas.publish();

    const answer = await areas.api.send('PUT', '/store/settings', {
      cookie: areas.owner.cookie,
      body: SETTINGS,
    });

    expect(answer).toMatchObject({ status: 200, body: { isPublished: true } });
  });

  it.each([
    ['an area turned off', () => areas.addArea({ isActive: false })],
    ['the area of another store', () => areas.addArea({}, areas.stores.b)],
  ])('AREA-30 does not count %s', async (_case, add) => {
    await add();

    const answer = await areas.publish();

    expect(answer).toMatchObject({ status: 409 });
    expect(answer.body).toEqual(WITHOUT_DELIVERY_METHOD);
    expect(await areas.readStore()).toMatchObject({ isPublished: false });
  });

  it('AREA-71 refuses the publication that waited for the last area to be turned off', async () => {
    const id = await areas.addArea();

    const answer = await areas.whileHolding(
      async (tx) => {
        await areas.lockStore(tx);
        await tx.client.deliveryZone.update({
          where: { tenantId_id: { tenantId: tx.tenantId, id } },
          data: { isActive: false },
        });
      },
      () => areas.publish(),
    );

    expect(answer.body).toEqual(WITHOUT_DELIVERY_METHOD);
    expect(await areas.readStore()).toMatchObject({ isPublished: false });
  });
});
