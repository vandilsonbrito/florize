import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AreasApi } from './areas-api.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const BATEL = { isServed: true, areaName: 'Batel', feeCents: 1800 };
/** Batel goes from 80420-000 to 80440-999: its two ends, one inside, one on each side. */
const CEPS = ['80420000', '80430000', '80440999', '80419999', '80441000', '01001000'];
const SERVED = [true, true, true, false, false, false];

describe('asking whether a CEP is served', () => {
  let areas: AreasApi;

  beforeAll(async () => {
    areas = await AreasApi.start();
  });

  beforeEach(async () => {
    await areas.reset();
    // Published, with the address saved and the pickup on.
    await areas.setStore({ isPublished: true });
  });

  afterAll(async () => {
    await areas?.api.stop();
  });

  const both = async (cep: string) => [await areas.lookup(cep), await areas.ask(cep)];

  it('AREA-18 AREA-20 gives the panel and the storefront the same answer for each CEP', async () => {
    await areas.addArea();

    for (const [index, cep] of CEPS.entries()) {
      const expected = SERVED[index]
        ? { ...BATEL, isPickupOffered: true }
        : { isServed: false, isPickupOffered: true };
      for (const answer of await both(cep)) {
        expect(answer.status, cep).toBe(200);
        expect(answer.body, cep).toEqual(expected);
      }
    }
  });

  it('AREA-19 does not offer a pickup that is turned off', async () => {
    await areas.addArea();
    await areas.setStore({ isPickupEnabled: false, isPublished: true });

    for (const answer of await both('01001000')) {
      expect(answer.body).toEqual({ isServed: false, isPickupOffered: false });
    }
    for (const answer of await both('80430000')) {
      expect(answer.body).toEqual({ ...BATEL, isPickupOffered: false });
    }
  });

  it('AREA-19 does not offer a pickup without an address', async () => {
    // Only a store that is not published may have the pickup on and no address.
    await areas.setStore({ pickupAddress: null, isPublished: false });

    const answer = await areas.lookup('01001000');

    expect(answer.body).toEqual({ isServed: false, isPickupOffered: false });
  });

  it('AREA-28 AREA-29 follows the pickup switch from the next question', async () => {
    await areas.addArea();

    for (const state of [false, true]) {
      await areas.turnPickup(state);
      for (const answer of await both('01001000')) {
        expect(answer.body).toEqual({ isServed: false, isPickupOffered: state });
      }
    }
  });

  it('AREA-06 AREA-07 follows the switch of an area from the next question', async () => {
    const id = await areas.addArea();

    for (const state of [false, true]) {
      await areas.turn(id, state);
      for (const answer of await both('80430000')) {
        expect(answer.body).toMatchObject({ isServed: state });
      }
    }
  });

  it('AREA-22 AREA-38 answers each store by its own areas', async () => {
    await areas.addArea();
    await areas.addArea({ name: 'Bairro da Loja B', feeCents: 900 }, areas.stores.b);
    await areas.addArea({ cepStart: 1001000, cepEnd: 1001999 }, areas.stores.b);
    await areas.setStore({ isPublished: true }, areas.stores.b);

    for (const answer of await both('80430000')) {
      expect(answer.body).toEqual({ ...BATEL, isPickupOffered: true });
    }
    expect((await areas.lookup('80430000', areas.ownerOfB)).body).toMatchObject({
      areaName: 'Bairro da Loja B',
      feeCents: 900,
    });
    expect((await areas.ask('80430000', 'loja-b')).body).toMatchObject({ feeCents: 900 });
    for (const answer of await both('01001000')) {
      expect(answer.body).toEqual({ isServed: false, isPickupOffered: true });
    }
  });

  it('AREA-26 tells the public only about the CEP it asked', async () => {
    await areas.addArea();
    await areas.addArea({ name: 'Centro', cepStart: 80010000, cepEnd: 80060999 });

    expect((await areas.ask('80430000')).body).toEqual({ ...BATEL, isPickupOffered: true });
  });

  it('AREA-23 answers the same 404 for a store that is not published or does not exist', async () => {
    await areas.addArea({}, areas.stores.b);

    const unpublished = await areas.ask('80430000', 'loja-b');
    const unknown = await areas.ask('80430000', 'nao-existe');
    const badCep = await areas.ask('123', 'loja-b');

    // The route exists: the published store answers it.
    expect(await areas.ask('80430000')).toMatchObject({ status: 200 });

    expect(unpublished).toMatchObject({ status: 404, body: NOT_FOUND });
    expect([unknown.text, badCep.text]).toEqual([unpublished.text, unpublished.text]);
    expect([unknown.status, badCep.status]).toEqual([404, 404]);
  });

  it.each(['', '8043000', '804300000', '80430 000', '80.430-000', 'abcdefgh'])(
    'AREA-24 AREA-25 refuses the CEP "%s" instead of saying it is not served',
    async (cep) => {
      for (const answer of await both(cep)) {
        expect(answer).toMatchObject({
          status: 422,
          body: { fields: [{ path: 'cep', code: 'INVALID_CEP' }] },
        });
      }
    },
  );

  it('AREA-25 reads a CEP with a hyphen and spaces around', async () => {
    await areas.addArea();

    for (const answer of await both(' 80430-000 ')) {
      expect(answer.body).toMatchObject(BATEL);
    }
  });

  it('AREA-21 answers from the areas of the store, asking no other service', async () => {
    await areas.addArea();
    const requests = vi.spyOn(globalThis, 'fetch');

    for (const answer of await both('80430000')) {
      expect(answer.body).toMatchObject(BATEL);
    }

    const addresses = requests.mock.calls.map(([address]) => String(address));
    requests.mockRestore();
    expect(addresses).toHaveLength(2);
    for (const address of addresses) expect(address).toContain(areas.api.app.url);
  });
});
