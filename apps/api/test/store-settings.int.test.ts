import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

const NOT_FOUND = { code: 'NOT_FOUND', message: 'Not found' };
const NEW_STORE_A = {
  name: 'Loja A',
  slug: 'loja-a',
  phone: null,
  pickupAddress: null,
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
  isPublished: false,
  logoPhotoId: null,
  logoUrl: null,
  brandColor: 'rose',
};
const COMPLETE = {
  name: 'Casa Jacinta',
  slug: 'casa-jacinta',
  phone: '41900000210',
  pickupAddress: 'Rua das Camélias, 210',
  timezone: 'America/Sao_Paulo',
  maxAdvanceDays: 30,
};
const SLUG_TAKEN = {
  code: 'SLUG_TAKEN',
  message: 'Conflict with the current state',
  fields: [{ path: 'slug', code: 'SLUG_TAKEN' }],
};

const incomplete = (...paths: string[]) => ({
  code: 'STORE_INCOMPLETE',
  message: 'The store does not meet the publication rule',
  fields: paths.map((path) => ({ path, code: 'REQUIRED_TO_PUBLISH' })),
});

describe('store settings', () => {
  let api: StoreApi;
  let stores: TwoStores;
  let owner: Person;
  let staff: Person;

  beforeAll(async () => {
    api = await StoreApi.start();
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    stores = await createTwoStores(api.service);
    owner = await api.signUp('Marina Lopes', { tenantId: stores.a, role: 'owner' });
    staff = await api.signUp('Tiago Reis', { tenantId: stores.a, role: 'staff' });
    api.app.clearLogs();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const read = ({ cookie }: Person, query = '') =>
    api.send('GET', `/store/settings${query}`, { cookie });

  /** Sends the six fields of the screen, filled in, with what the test changes. */
  const save = ({ cookie }: Person, change: Record<string, unknown> = {}, query = '') =>
    api.send('PUT', `/store/settings${query}`, { cookie, body: { ...COMPLETE, ...change } });

  const readRow = (id: string) => api.service.client.tenant.findUniqueOrThrow({ where: { id } });

  /** Store A as it is after being published, with every field filled in. */
  const publish = () =>
    api.service.client.tenant.update({
      where: { id: stores.a },
      data: { ...COMPLETE, isPublished: true },
    });

  /** Every row of every table, to prove what a request changed. */
  async function readEveryTable(): Promise<Record<string, unknown[]>> {
    const tables = await api.database.query<{ name: string }>(
      'florize_migrator',
      `SELECT tablename AS name FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`,
    );
    const rows: Record<string, unknown[]> = {};
    for (const { name } of tables) {
      rows[name] = await api.database.query(
        'florize_migrator',
        `SELECT to_jsonb(t) AS row FROM ${name} t ORDER BY t::text`,
      );
    }
    return rows;
  }

  /** The tables whose rows differ, each with the ids of the rows that are new or gone. */
  async function changesMadeBy(request: () => Promise<unknown>) {
    const before = await readEveryTable();
    await request();
    const after = await readEveryTable();
    const texts = (rows: unknown[] = []) => rows.map((row) => JSON.stringify(row));

    return Object.keys(after).flatMap((table) => {
      const [was, is] = [texts(before[table]), texts(after[table])];
      const differ = [...was, ...is].filter((row) => !was.includes(row) || !is.includes(row));
      return differ.length
        ? [{ table, ids: [...new Set(differ.map((row) => JSON.parse(row).row.id))] }]
        : [];
    });
  }

  const setPublished = ({ cookie }: Person, isPublished: unknown) =>
    api.send('PUT', '/store/publication', { cookie, body: { isPublished } });

  /**
   * Holds the row of store A, sends the two requests one after the other and lets them go only when
   * the database has both waiting. So they overlap for sure, in the order given.
   */
  async function sendWhileLocked<T>(first: () => Promise<T>, second: () => Promise<T>) {
    const holder = new Client({ connectionString: api.database.url('florize_migrator') });
    await holder.connect();
    const waitFor = (count: number) =>
      vi.waitFor(
        async () => {
          const { rows } = await holder.query('SELECT 1 FROM pg_locks WHERE NOT granted');
          expect(rows).toHaveLength(count);
        },
        { timeout: 1_500, interval: 10 },
      );
    try {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM tenants WHERE id = $1 FOR UPDATE', [stores.a]);
      const one = first();
      await waitFor(1);
      const two = second();
      await waitFor(2);
      await holder.query('COMMIT');
      return await Promise.all([one, two]);
    } finally {
      await holder.end();
    }
  }

  describe('of the store of who asks', () => {
    let otherStore: unknown;

    beforeEach(async () => {
      otherStore = await readRow(stores.b);
    });

    afterEach(async () => {
      expect(await readRow(stores.b)).toEqual(otherStore);
    });

    it('CONF-18 starts a new store with the Sao Paulo time zone and 30 days', async () => {
      expect(await read(owner)).toMatchObject({ status: 200, body: NEW_STORE_A });
    });

    it('CONF-02 answers the saved values of the store of who asks', async () => {
      const saved = {
        phone: '41900000210',
        pickupAddress: 'Rua das Camélias, 210',
        timezone: 'America/Manaus',
        maxAdvanceDays: 10,
        isPublished: true,
      };
      await api.service.client.tenant.update({ where: { id: stores.a }, data: saved });

      expect((await read(owner)).body).toEqual({ ...NEW_STORE_A, ...saved });
    });

    it('CONF-16 answers 403 to staff and 401 without a session', async () => {
      expect(await read(staff)).toMatchObject({
        status: 403,
        body: { code: 'FORBIDDEN', message: 'Not allowed' },
      });
      expect((await api.send('GET', '/store/settings')).status).toBe(401);
    });

    it('CONF-17 answers 404 for the settings of another store', async () => {
      // The route of the own store exists, so the 404 below is about the other one.
      expect((await read(owner)).status).toBe(200);

      for (const store of [stores.b, 'loja-b']) {
        for (const path of [
          `/stores/${store}/settings`,
          `/store/${store}/settings`,
          `/store/settings/${store}`,
        ]) {
          expect(await api.send('GET', path, owner), path).toMatchObject({
            status: 404,
            body: NOT_FOUND,
          });
        }
      }
    });

    it('CONF-17 ignores a store id in the query', async () => {
      const answer = await read(owner, `?tenantId=${stores.b}&id=${stores.b}&slug=loja-b`);

      expect(answer).toMatchObject({ status: 200, body: NEW_STORE_A });
    });

    it('CONF-03 saves the settings and answers them as saved', async () => {
      const change = { name: '  Casa Jacinta  ', phone: '(41) 90000-0210' };

      const answer = await save(owner, change);

      expect(answer).toMatchObject({ status: 200, body: { ...COMPLETE, isPublished: false } });
      expect((await read(owner)).body).toEqual(answer.body);
    });

    it('CONF-05 answers 422 for every invalid field and saves nothing', async () => {
      const before = await readRow(stores.a);

      // The name and the address are valid, and are not saved either.
      const answer = await save(owner, { phone: '123', timezone: 'UTC', maxAdvanceDays: 366 });

      expect(answer).toMatchObject({
        status: 422,
        body: {
          code: 'VALIDATION_FAILED',
          fields: [
            { path: 'phone', code: 'INVALID_PHONE' },
            { path: 'timezone', code: 'INVALID_TIMEZONE' },
            { path: 'maxAdvanceDays', code: 'OUT_OF_RANGE' },
          ],
        },
      });
      expect(await readRow(stores.a)).toEqual(before);
    });

    it('CONF-06 answers 409 for an address in use and saves nothing', async () => {
      const before = await readRow(stores.a);

      const answer = await save(owner, { slug: 'loja-b' });

      expect(answer.status).toBe(409);
      expect(answer.body).toEqual(SLUG_TAKEN);
      expect(await readRow(stores.a)).toEqual(before);
    });

    it('CONF-10 keeps the lead time and the pickup switch', async () => {
      await read(owner);
      // Other screens change them while this one is open.
      await api.database.query(
        'florize_migrator',
        'UPDATE tenants SET min_lead_hours = 24, is_pickup_enabled = false WHERE id = $1',
        [stores.a],
      );

      const answer = await save(owner, { minLeadHours: 0, isPickupEnabled: true });

      expect(answer.status).toBe(200);
      expect(await readRow(stores.a)).toMatchObject({ minLeadHours: 24, isPickupEnabled: false });
    });

    it('CONF-16 answers 403 to staff and changes nothing', async () => {
      const before = await readRow(stores.a);

      expect(await save(staff)).toMatchObject({ status: 403, body: { code: 'FORBIDDEN' } });
      expect((await api.send('PUT', '/store/settings', { body: COMPLETE })).status).toBe(401);
      expect(await readRow(stores.a)).toEqual(before);
    });

    it('CONF-17 answers 404 to a change at an address of another store', async () => {
      for (const path of [`/stores/${stores.b}/settings`, `/store/settings/${stores.b}`]) {
        expect(
          await api.send('PUT', path, { cookie: owner.cookie, body: COMPLETE }),
          path,
        ).toMatchObject({ status: 404, body: NOT_FOUND });
      }
    });

    it('CONF-17 ignores a store id in the body and in the query', async () => {
      const other = stores.b;

      const answer = await save(owner, { id: other, tenantId: other }, `?tenantId=${other}`);

      expect(answer.status).toBe(200);
      expect(await readRow(stores.a)).toMatchObject({ slug: COMPLETE.slug });
    });

    it('CONF-19 uses the new time zone in the next request', async () => {
      await save(owner, { timezone: 'America/Manaus' });

      expect((await read(owner)).body).toMatchObject({ timezone: 'America/Manaus' });
    });

    it('CONF-20 uses the new day limit in the next request', async () => {
      await save(owner, { maxAdvanceDays: 365 });

      expect((await read(owner)).body).toMatchObject({ maxAdvanceDays: 365 });
    });

    // Orders and slots do not exist yet: the proof is that nothing but the store row changes.
    it.each([
      ['CONF-22', 'the limit goes down', { maxAdvanceDays: 1 }],
      ['CONF-23', 'the time zone changes', { timezone: 'America/Noronha' }],
    ])('%s changes only the store row when %s', async (_id, _when, change) => {
      await save(owner);

      const changes = await changesMadeBy(() => save(owner, change));

      expect(changes).toEqual([{ table: 'tenants', ids: [stores.a] }]);
    });

    it.each([
      ['CONF-46', 'phone', 'phone'],
      ['CONF-47', 'pickup address', 'pickupAddress'],
    ])('%s refuses to remove the %s of a published store', async (_id, _name, field) => {
      await publish();
      const before = await readRow(stores.a);

      const answer = await save(owner, { name: 'Outro nome', [field]: '' });

      expect(answer.status).toBe(409);
      expect(answer.body).toEqual(incomplete(field));
      expect(await readRow(stores.a)).toEqual(before);
    });

    it('CONF-29 lists every gap that a change would open', async () => {
      await publish();

      const answer = await save(owner, { phone: null, pickupAddress: null });

      expect(answer.body).toEqual(incomplete('phone', 'pickupAddress'));
    });

    it('CONF-49 lets an unpublished store remove phone and address', async () => {
      await save(owner);

      const answer = await save(owner, { phone: '', pickupAddress: '' });

      expect(answer).toMatchObject({ status: 200, body: { phone: null, pickupAddress: null } });
      expect(await readRow(stores.a)).toMatchObject({ phone: null, pickupAddress: null });
    });

    it('CONF-50 changes phone and address of a published store', async () => {
      await publish();
      const change = { phone: '4130000210', pickupAddress: 'Rua das Rosas, 7' };

      const answer = await save(owner, change);

      expect(answer).toMatchObject({ status: 200, body: { ...change, isPublished: true } });
      expect(await readRow(stores.a)).toMatchObject({ ...change, isPublished: true });
    });

    it('CONF-37 keeps the phone and the address out of the logs', async () => {
      expect((await save(owner)).status).toBe(200);
      expect((await setPublished(owner, true)).status).toBe(204);
      expect((await save(owner, { phone: '' })).status).toBe(409);
      expect((await save(owner, { slug: 'loja-b' })).status).toBe(409);
      expect((await setPublished(owner, false)).status).toBe(204);
      // Refused with the pickup address still there.
      expect((await save(owner, { phone: '' })).status).toBe(200);
      expect((await setPublished(owner, true)).status).toBe(409);
      expect((await save(owner, { maxAdvanceDays: 0 })).status).toBe(422);
      await api.app.waitForLog(({ statusCode }) => statusCode === 422);

      for (const personal of [COMPLETE.phone, COMPLETE.pickupAddress, 'Camélias']) {
        expect(api.app.rawLogs()).not.toContain(personal);
      }
    });

    it('CONF-25 publishes a store with phone and pickup address', async () => {
      await save(owner);

      const answer = await setPublished(owner, true);

      expect(answer).toMatchObject({ status: 204, text: '' });
      expect((await read(owner)).body).toMatchObject({ isPublished: true });
    });

    it.each([
      ['CONF-27', 'without a phone', { phone: null }, true, ['phone']],
      [
        'CONF-52',
        'with pickup on and no address',
        { pickupAddress: null },
        true,
        ['pickupAddress'],
      ],
      [
        'CONF-28',
        'without a way to receive the order',
        { pickupAddress: null },
        false,
        ['deliveryMethod'],
      ],
      [
        'CONF-29',
        'and lists everything that is missing',
        { phone: null, pickupAddress: null },
        true,
        ['phone', 'pickupAddress'],
      ],
    ])('%s refuses to publish %s', async (_id, _case, missing, isPickupEnabled, gaps) => {
      await save(owner, missing);
      await api.database.query(
        'florize_migrator',
        'UPDATE tenants SET is_pickup_enabled = $2 WHERE id = $1',
        [stores.a, isPickupEnabled],
      );

      const answer = await setPublished(owner, true);

      expect(answer.status).toBe(409);
      expect(answer.body).toEqual(incomplete(...gaps));
      expect(await readRow(stores.a)).toMatchObject({ isPublished: false });
    });

    it.each([undefined, null, 'true', 1])(
      'CONF-05 refuses the publication state %j',
      async (state) => {
        expect(await setPublished(owner, state)).toMatchObject({
          status: 422,
          body: { fields: [{ path: 'isPublished', code: 'REQUIRED' }] },
        });
      },
    );

    it('CONF-32 accepts the same state twice and records it once', async () => {
      await save(owner);
      for (const state of [true, true, false, false]) {
        expect((await setPublished(owner, state)).status).toBe(204);
        expect(await readRow(stores.a)).toMatchObject({ isPublished: state });
      }
      await api.app.waitForLog(({ msg }) => msg === 'store unpublished');

      const records = api.app.logs().map(({ msg }) => msg);
      expect(records.filter((msg) => msg === 'store published')).toHaveLength(1);
      expect(records.filter((msg) => msg === 'store unpublished')).toHaveLength(1);
    });

    it('CONF-33 answers 403 to staff who publishes or unpublishes', async () => {
      await publish();

      for (const state of [true, false]) {
        expect(await setPublished(staff, state)).toMatchObject({ status: 403 });
      }
      expect((await api.send('PUT', '/store/publication', { body: {} })).status).toBe(401);
      expect(await readRow(stores.a)).toMatchObject({ isPublished: true });
    });

    // There are no products yet, so every published store of this test has none.
    it('CONF-34 keeps a store without products published', async () => {
      await save(owner);
      await setPublished(owner, true);

      expect((await save(owner)).body).toMatchObject({ isPublished: true });
    });

    it.each([
      ['store published', true],
      ['store unpublished', false],
    ])('CONF-36 logs who published or unpublished the store: %s', async (msg, state) => {
      await publish();
      await api.service.client.tenant.update({
        where: { id: stores.a },
        data: { isPublished: !state },
      });

      await setPublished(owner, state);

      expect(await api.app.waitForLog((record) => record.msg === msg)).toEqual({
        level: 'info',
        time: expect.any(String),
        name: 'api',
        context: 'StoreSettingsService',
        correlationId: expect.any(String),
        tenantId: stores.a,
        userId: owner.userId,
        msg,
      });
    });

    it('CONF-53 changes only the store row when unpublishing', async () => {
      await publish();

      const changes = await changesMadeBy(() => setPublished(owner, false));

      expect(changes).toEqual([{ table: 'tenants', ids: [stores.a] }]);
    });

    it('CONF-54 keeps the dashboard working while unpublished', async () => {
      await publish();
      await setPublished(owner, false);

      for (const person of [owner, staff]) {
        expect(await api.send('GET', '/me', person)).toMatchObject({
          status: 200,
          body: { store: { slug: COMPLETE.slug } },
        });
      }
      expect((await read(owner)).status).toBe(200);
      expect((await save(owner, { name: 'Outro nome' })).status).toBe(200);
    });

    it('CONF-51 never leaves a published store without a phone', async () => {
      for (let round = 0; round < 20; round += 1) {
        await api.service.client.tenant.update({
          where: { id: stores.a },
          data: { ...COMPLETE, isPublished: false },
        });
        const publishStore = () => setPublished(owner, true);
        const removePhone = () => save(owner, { phone: '' });
        const isPublishFirst = round % 2 === 0;

        const answers = isPublishFirst
          ? await sendWhileLocked(publishStore, removePhone)
          : await sendWhileLocked(removePhone, publishStore);

        // The first one is accepted, and the second one finds what it left.
        expect(
          answers.map(({ status }) => status),
          `round ${round}`,
        ).toEqual([isPublishFirst ? 204 : 200, 409]);
        expect(await readRow(stores.a)).toMatchObject(
          isPublishFirst
            ? { isPublished: true, phone: COMPLETE.phone }
            : { isPublished: false, phone: null },
        );
      }
    });
  });

  describe('found by its address', () => {
    const visit = (slug: string) => api.send('GET', `/stores/${slug}`);

    beforeEach(async () => {
      await save(owner);
    });

    it('CONF-30 finds the store right after publishing', async () => {
      await setPublished(owner, true);

      const answer = await visit(COMPLETE.slug);

      // The public profile: the address of the pickup, and nothing of who owns the store.
      expect(answer.status).toBe(200);
      const { name, phone, pickupAddress } = COMPLETE;
      expect(answer.body).toEqual({
        id: stores.a,
        name,
        phone,
        pickupAddress,
        isDeliveryOffered: false,
        logoUrl: null,
        brandColor: 'rose',
        isPaymentSimulated: true,
      });
    });

    it('CONF-31 answers 404 right after unpublishing', async () => {
      await setPublished(owner, true);
      expect((await visit(COMPLETE.slug)).status).toBe(200);

      await setPublished(owner, false);

      expect(await visit(COMPLETE.slug)).toMatchObject({ status: 404, body: NOT_FOUND });
    });

    it('CONF-43 finds the store only by the new address', async () => {
      await setPublished(owner, true);

      await save(owner, { slug: 'jacinta-flores' });

      expect((await visit('jacinta-flores')).body).toMatchObject({ name: COMPLETE.name });
      const [old, unknown] = [await visit(COMPLETE.slug), await visit('nao-existe')];
      const unpublished = await visit('loja-b');
      expect(old).toMatchObject({ status: 404, body: NOT_FOUND });
      expect([unknown.text, unpublished.text]).toEqual([old.text, old.text]);
    });
  });

  describe('between two stores', () => {
    let ana: Person;

    beforeEach(async () => {
      ana = await api.signUp('Ana Souza', { tenantId: stores.b, role: 'owner' });
    });

    it('CONF-45 gives an abandoned address to another store', async () => {
      await save(owner);

      const answer = await save(ana, { slug: 'loja-a' });

      expect(answer).toMatchObject({ status: 200, body: { slug: 'loja-a' } });
      expect(await readRow(stores.a)).toMatchObject({ slug: COMPLETE.slug });
    });

    it('CONF-35 gives a disputed address to one store', async () => {
      for (let round = 0; round < 20; round += 1) {
        const slug = `disputado-${round}`;

        const answers = await Promise.all([save(owner, { slug }), save(ana, { slug })]);

        expect(answers.map(({ status }) => status).sort(), slug).toEqual([200, 409]);
        expect(answers.find(({ status }) => status === 409)?.body).toEqual(SLUG_TAKEN);
        expect(await api.service.client.tenant.count({ where: { slug } })).toBe(1);
      }
    });

    it('CONF-35 gives an address to a new store or to an edit, never to both', async () => {
      for (let round = 0; round < 20; round += 1) {
        const slug = `novo-${round}`;
        const newcomer = await api.signUp('Bia Ramos');
        const createStore = () =>
          api.send('POST', '/stores', {
            cookie: newcomer.cookie,
            body: { storeName: 'Loja nova', slug },
          });
        const signUp = () =>
          api.send('POST', '/signup', {
            body: {
              storeName: 'Loja nova',
              slug,
              name: 'Bia Ramos',
              email: `bia-${round}@example.com`,
              password: 'uma senha longa',
            },
          });

        const answers = await Promise.all([
          save(owner, { slug }),
          round % 2 ? signUp() : createStore(),
        ]);

        expect(
          answers.filter(({ status }) => status < 300),
          slug,
        ).toHaveLength(1);
        expect(answers.find(({ status }) => status === 409)?.body).toMatchObject({
          code: 'SLUG_TAKEN',
        });
        expect(await api.service.client.tenant.count({ where: { slug } })).toBe(1);
      }
    });
  });
});
