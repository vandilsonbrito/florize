import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { TenantTransaction } from '../src/shared/database/database.service.js';
import { AreasApi } from './areas-api.js';
import type { Answer, Person } from './store-api.js';

const ROUNDS = 20;
const ADDRESS = 'Rua das Camélias, 210';
const SETTINGS = {
  name: 'Loja A',
  slug: 'loja-a',
  phone: '41900000210',
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};
const AREA = { name: 'Centro', cepStart: '80010000', cepEnd: '80060999', feeCents: 900 };

const statusesOf = (answers: Answer[]) => answers.map(({ status }) => status).sort();

describe('delivery areas under races, from outside and in the log', () => {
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

  /** A published store always has a way of receiving, and an address while the pickup is on. */
  async function expectCompleteStore(round: number): Promise<void> {
    const { isPublished, isPickupEnabled, pickupAddress } = await areas.readStore();
    if (!isPublished) return;
    const areaOn = (await areas.rows()).some(({ is_active }) => is_active);
    expect(isPickupEnabled || areaOn, `round ${round}: no way of receiving`).toBe(true);
    expect(!isPickupEnabled || pickupAddress !== null, `round ${round}: no address`).toBe(true);
  }

  /** Both changes at once, from the same start, `ROUNDS` times: one is saved and one refused. */
  async function race(
    start: () => Promise<string>,
    changes: (areaId: string) => Promise<Answer>[],
  ): Promise<void> {
    for (let round = 0; round < ROUNDS; round++) {
      await areas.api.database.query('florize_migrator', 'TRUNCATE delivery_zones');
      const id = await start();

      const answers = await Promise.all(changes(id));

      expect(statusesOf(answers).at(-1), `round ${round}`).toBe(409);
      expect(statusesOf(answers)[0], `round ${round}`).toBeLessThan(300);
      await expectCompleteStore(round);
    }
  }

  const saveWithoutAddress = () =>
    areas.api.send('PUT', '/store/settings', {
      cookie: areas.owner.cookie,
      body: { ...SETTINGS, pickupAddress: null },
    });

  /** Store A with one area on, as the test says for the rest. */
  async function storeWithOneArea(changes: Record<string, unknown>): Promise<string> {
    await areas.setStore(changes);
    return areas.addArea();
  }

  const turnAreaOff = ({ client, tenantId }: TenantTransaction, id: string) =>
    client.deliveryZone.update({
      where: { tenantId_id: { tenantId, id } },
      data: { isActive: false },
    });

  const changeStore = ({ client, tenantId }: TenantTransaction, data: object) =>
    client.tenant.update({ where: { id: tenantId }, data });

  describe('two switches at the same time', () => {
    it('AREA-69 turns off the pickup or the last area of a published store, never both', async () => {
      await race(
        () => storeWithOneArea({ isPublished: true, isPickupEnabled: true }),
        (id) => [areas.turnPickup(false), areas.turn(id, false)],
      );
    });

    it('AREA-70 turns the pickup on or erases its address, never both', async () => {
      await race(
        () => storeWithOneArea({ isPublished: true, isPickupEnabled: false }),
        () => [areas.turnPickup(true), saveWithoutAddress()],
      );
    });

    it.each(['the last area', 'the pickup'])(
      'AREA-71 publishes the store or turns off %s, never both',
      async (way) => {
        const onlyPickup = way === 'the pickup';
        await race(
          async () => {
            const id = await storeWithOneArea({ isPublished: false, isPickupEnabled: onlyPickup });
            if (onlyPickup)
              await areas.api.database.query('florize_migrator', 'TRUNCATE delivery_zones');
            return id;
          },
          (id) => [areas.publish(), onlyPickup ? areas.turnPickup(false) : areas.turn(id, false)],
        );
      },
    );

    it('AREA-69 refuses the pickup switch that waited for the last area to go off', async () => {
      const id = await storeWithOneArea({ isPublished: true });

      const answer = await areas.whileHolding(
        async (tx) => {
          await areas.lockStore(tx);
          await turnAreaOff(tx, id);
        },
        () => areas.turnPickup(false),
      );

      expect(answer.status).toBe(409);
      expect(await areas.readStore()).toMatchObject({ isPickupEnabled: true });
    });

    it('AREA-70 refuses to turn on the pickup that waited for the address to be erased', async () => {
      await storeWithOneArea({ isPublished: true, isPickupEnabled: false });

      const answer = await areas.whileHolding(
        async (tx) => {
          await areas.lockStore(tx);
          await changeStore(tx, { pickupAddress: null });
        },
        () => areas.turnPickup(true),
      );

      expect(answer.status).toBe(409);
      expect(await areas.readStore()).toMatchObject({ isPickupEnabled: false });
    });

    it('AREA-70 refuses to erase the address that waited for the pickup to go on', async () => {
      await storeWithOneArea({ isPublished: true, isPickupEnabled: false });

      const answer = await areas.whileHolding(async (tx) => {
        await areas.lockStore(tx);
        await changeStore(tx, { isPickupEnabled: true });
      }, saveWithoutAddress);

      expect(answer.status).toBe(409);
      expect(await areas.readStore()).toMatchObject({ pickupAddress: ADDRESS });
    });

    it('AREA-71 refuses to turn off the pickup that waited for the publication', async () => {
      await areas.setStore({ isPublished: false });

      const answer = await areas.whileHolding(
        async (tx) => {
          await areas.lockStore(tx);
          await changeStore(tx, { isPublished: true });
        },
        () => areas.turnPickup(false),
      );

      expect(answer.status).toBe(409);
      expect(await areas.readStore()).toMatchObject({ isPickupEnabled: true });
    });
  });

  describe('who may call the routes of the panel', () => {
    const routes = (id: string, person: Person | null): [string, () => Promise<Answer>][] => [
      ['GET /store/areas', () => areas.list('', person)],
      ['POST /store/areas', () => areas.create({ id: randomUUID(), ...AREA }, person)],
      ['GET /store/areas/{id}', () => areas.read(id, person)],
      ['PUT /store/areas/{id}', () => areas.update(id, AREA, person)],
      ['PUT /store/areas/{id}/active', () => areas.turn(id, false, person)],
      ['GET /store/areas/lookup', () => areas.lookup('80430000', person)],
      ['GET /store/pickup', () => areas.pickup(person)],
      ['PUT /store/pickup', () => areas.turnPickup(false, person)],
    ];

    async function expectRefusal(person: Person | null, status: number): Promise<void> {
      const own = await areas.addArea();
      const other = await areas.addArea({}, areas.stores.b);
      const state = async () => [await areas.rows(), await areas.readStore()];
      const before = await state();

      for (const id of [own, other, randomUUID()]) {
        for (const [route, call] of routes(id, person)) {
          expect((await call()).status, `${route} ${id}`).toBe(status);
        }
      }

      expect(await state()).toEqual(before);
    }

    it('AREA-36 answers 401 to who is not signed in, on every route', async () => {
      await expectRefusal(null, 401);
    });

    it('AREA-35 answers 403 to staff on every route, whatever the area', async () => {
      await expectRefusal(areas.staff, 403);
    });

    it('AREA-72 answers 403 to a revoked owner before looking for the area', async () => {
      await areas.api.changeMembership(areas.owner, 'revoked_at = now()');

      await expectRefusal(areas.owner, 403);
    });

    it('AREA-37 answers 404 for an area of another store on every route with its id', async () => {
      const id = await areas.addArea({}, areas.stores.b);
      const before = await areas.rows(areas.stores.b);
      const withId = routes(id, areas.owner).filter(([route]) => route.includes('{id}'));

      expect(withId).toHaveLength(3);
      for (const [route, call] of withId) {
        expect(await call(), route).toMatchObject({ status: 404, body: { code: 'NOT_FOUND' } });
      }
      expect(await areas.rows(areas.stores.b)).toEqual(before);
    });
  });

  describe('what a change touches', () => {
    /** The tables whose rows are not the same after the request. */
    async function changedBy(request: () => Promise<Answer>): Promise<string[]> {
      const tables = await areas.api.database.query<{ name: string }>(
        'florize_migrator',
        `SELECT tablename AS name FROM pg_tables
         WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`,
      );
      const read = () =>
        Promise.all(
          tables.map(async ({ name }) =>
            JSON.stringify(
              await areas.api.database.queryAsSuperuser(
                `SELECT to_jsonb(t) AS row FROM ${name} t ORDER BY t::text`,
              ),
            ),
          ),
        );
      const before = await read();
      expect((await request()).status).toBeLessThan(300);
      const after = await read();
      return tables.filter((_, index) => before[index] !== after[index]).map(({ name }) => name);
    }

    it('AREA-17 changes only the areas when an area is edited or turned off', async () => {
      const id = await areas.addArea();

      expect(await changedBy(() => areas.update(id, AREA))).toEqual(['delivery_zones']);
      expect(await changedBy(() => areas.turn(id, false))).toEqual(['delivery_zones']);
    });

    it('AREA-31 changes only the store when the pickup is turned off', async () => {
      expect(await changedBy(() => areas.turnPickup(false))).toEqual(['tenants']);
    });
  });

  describe('log', () => {
    const who = () => ({ tenantId: areas.stores.a, userId: areas.owner.userId });

    it('AREA-57 logs who created or edited an area, with the id of the request', async () => {
      const id = randomUUID();
      await areas.create({ id, ...AREA });
      await areas.update(id, AREA);

      for (const change of ['area creation saved', 'area update saved']) {
        const record = await areas.api.app.waitForLog(({ msg }) => msg === change);
        expect(record).toMatchObject({ ...who(), correlationId: expect.any(String) });
      }
    });

    it('AREA-57 does not write the CEP that was asked, answered or refused', async () => {
      await areas.setStore({ isPublished: true });
      const requests = [
        () => areas.ask('87654-321'),
        () => areas.ask('87654321'),
        () => areas.ask('87654321', 'loja-b'),
        () => areas.ask('876543210'),
        () => areas.lookup('87654321'),
        () => areas.lookup('87654321', areas.staff),
        () => areas.lookup('87654321', null),
      ];

      const statuses = [];
      for (const request of requests) statuses.push((await request()).status);
      await areas.api.app.waitForLog(
        () =>
          areas.api.app.logs().filter(({ msg }) => msg === 'request completed').length >=
          requests.length,
      );

      expect(statuses).toEqual([200, 200, 404, 422, 200, 403, 401]);
      expect(areas.api.app.rawLogs()).not.toMatch(/87654/);
    });
  });
});
