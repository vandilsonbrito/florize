import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemsController } from './item-routes.js';
import { StoreApi } from './store-api.js';
import { createTestTables } from './tenant-tables.js';

const VALID = {
  storeName: 'Casa das Flores',
  slug: 'casa-das-flores',
  name: 'Marina Lopes',
  email: 'marina@example.com',
  password: 'girassol amarelo',
};
const COOKIE =
  /^(__Host-florize_session=([\w-]{43})); Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/;
const TABLES = ['tenants', 'users', 'memberships', 'sessions'];

const SLUG_TAKEN = { path: 'slug', code: 'SLUG_TAKEN' };
const EMAIL_TAKEN = { path: 'email', code: 'EMAIL_TAKEN' };

/** An address with this many characters. */
const emailOf = (length: number) => `${'a'.repeat(length - '@example.com'.length)}@example.com`;

describe('POST /signup', () => {
  let api: StoreApi;

  beforeAll(async () => {
    api = await StoreApi.start([ItemsController]);
    await createTestTables(api.database);
    await api.database.query(
      'florize_migrator',
      `CREATE FUNCTION fail() RETURNS trigger LANGUAGE plpgsql AS
         'BEGIN RAISE EXCEPTION ''the write failed''; END'`,
    );
  });

  beforeEach(async () => {
    await api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    api.app.clearLogs();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await api?.stop();
  });

  const signUp = (changes: object = {}) =>
    api.send('POST', '/signup', { body: { ...VALID, ...changes } });
  const signIn = (password: string) =>
    api.send('POST', '/session', { body: { email: VALID.email, password } });

  async function countRows(): Promise<number[]> {
    const counts = [];
    for (const table of TABLES) {
      counts.push((await api.database.query('florize_app', `SELECT 1 FROM ${table}`)).length);
    }
    return counts;
  }

  it('AUTH-03 creates the store, the account and the active membership of its owner', async () => {
    expect(await signUp()).toMatchObject({ status: 201, text: '' });

    const memberships = await api.service.client.membership.findMany({
      select: {
        role: true,
        revokedAt: true,
        tenant: { select: { name: true, slug: true } },
        user: { select: { name: true, email: true } },
      },
    });
    expect(memberships).toEqual([
      {
        role: 'owner',
        revokedAt: null,
        tenant: { name: 'Casa das Flores', slug: 'casa-das-flores' },
        user: { name: 'Marina Lopes', email: 'marina@example.com' },
      },
    ]);
    expect(await countRows()).toEqual([1, 1, 1, 1]);
  });

  it('AUTH-04 creates the store with the initial values, whatever the request says', async () => {
    await signUp({ isPublished: true, timezone: 'UTC', phone: '48999990000', minLeadHours: 0 });

    expect(await api.service.client.tenant.findFirst()).toMatchObject({
      timezone: 'America/Sao_Paulo',
      minLeadHours: 2,
      maxAdvanceDays: 30,
      isPickupEnabled: true,
      isPublished: false,
      phone: null,
    });
  });

  it('AUTH-05 opens the session of the person, already in the new store', async () => {
    const { setCookie } = await signUp();

    const cookie = COOKIE.exec(setCookie ?? '')?.[1];
    expect(await api.send('GET', '/items', { cookie })).toMatchObject({ status: 200, body: [] });
  });

  it('AUTH-06 answers 422 with one error for each invalid field, and creates nothing', async () => {
    const empty = { storeName: ' ', slug: '', name: '', email: ' ', password: '' };
    const required = Object.keys(empty).map((path) => ({ path, code: 'REQUIRED' }));

    const answers = [await signUp(empty), await api.send('POST', '/signup', { body: {} })];

    for (const { status, body, setCookie } of answers) {
      expect(status).toBe(422);
      expect(body).toEqual({
        code: 'VALIDATION_FAILED',
        message: 'Invalid fields',
        fields: required,
      });
      expect(setCookie).toBeNull();
    }
    expect(await countRows()).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ['AUTH-06', 'email', 'marina', 'INVALID_EMAIL'],
    ['AUTH-06', 'email', 'marina@example', 'INVALID_EMAIL'],
    ['AUTH-06', 'email', 'marina lopes@example.com', 'INVALID_EMAIL'],
    ['AUTH-06', 'password', 'a'.repeat(9), 'TOO_SHORT'],
    ['AUTH-06', 'storeName', 'Casa\0Jacinta', 'INVALID_TEXT'],
    ['AUTH-06', 'name', 'Marina\0Lopes', 'INVALID_TEXT'],
    ['AUTH-06', 'email', 'marina\0@example.com', 'INVALID_TEXT'],
    ['AUTH-60', 'storeName', 'a'.repeat(81), 'TOO_LONG'],
    ['AUTH-60', 'name', 'a'.repeat(81), 'TOO_LONG'],
    ['AUTH-60', 'email', emailOf(255), 'TOO_LONG'],
    ['AUTH-60', 'password', 'a'.repeat(129), 'TOO_LONG'],
    ['AUTH-61', 'slug', 'ab', 'TOO_SHORT'],
    ['AUTH-61', 'slug', 'a'.repeat(51), 'TOO_LONG'],
    ['AUTH-61', 'slug', 'Casa-das-Flores', 'INVALID_SLUG'],
    ['AUTH-61', 'slug', 'casa-das-flôres', 'INVALID_SLUG'],
    ['AUTH-61', 'slug', 'casa das flores', 'INVALID_SLUG'],
    ['AUTH-61', 'slug', 'casa_das_flores', 'INVALID_SLUG'],
    ['AUTH-61', 'slug', ' casa ', 'INVALID_SLUG'],
  ])('%s refuses the %s "%s" with %s, and creates nothing', async (_id, path, value, code) => {
    expect(await signUp({ [path]: value })).toMatchObject({
      status: 422,
      body: { fields: [{ path, code }] },
    });
    expect(await countRows()).toEqual([0, 0, 0, 0]);
  });

  it.each([
    ['AUTH-53', 'password', 'a'.repeat(10)],
    ['AUTH-60', 'storeName', 'a'.repeat(80)],
    // One character for the person and for the database, and two for JavaScript.
    ['AUTH-60', 'name', '🌻'.repeat(80)],
    ['AUTH-60', 'email', emailOf(254)],
    ['AUTH-60', 'password', 'a'.repeat(128)],
    ['AUTH-61', 'slug', 'abc'],
    ['AUTH-61', 'slug', 'a0-'.repeat(17).slice(0, 50)],
  ])('%s accepts a %s at the limit', async (_id, path, value) => {
    expect((await signUp({ [path]: value })).status).toBe(201);
    expect(await countRows()).toEqual([1, 1, 1, 1]);
  });

  it('AUTH-07 refuses the address of another store, and creates nothing', async () => {
    await signUp();

    const answer = await signUp({ email: 'ana@example.com' });

    expect(answer.setCookie).toBeNull();
    expect(answer).toMatchObject({
      status: 409,
      body: { code: 'SLUG_TAKEN', fields: [SLUG_TAKEN] },
    });
    expect(await countRows()).toEqual([1, 1, 1, 1]);
  });

  it('AUTH-59 refuses the e-mail of another account, and creates nothing', async () => {
    await signUp();

    const answer = await signUp({ slug: 'outra-loja', email: ' MARINA@example.com ' });

    expect(answer.setCookie).toBeNull();
    expect(answer).toMatchObject({
      status: 409,
      body: { code: 'EMAIL_TAKEN', fields: [EMAIL_TAKEN] },
    });
    expect(await countRows()).toEqual([1, 1, 1, 1]);
  });

  it('AUTH-59 tells at once that both the address and the e-mail are taken', async () => {
    await signUp();

    expect(await signUp()).toMatchObject({
      status: 409,
      body: { code: 'SLUG_TAKEN', fields: [SLUG_TAKEN, EMAIL_TAKEN] },
    });
  });

  it.each([
    ['AUTH-09', 'address', 'SLUG_TAKEN', (i: number) => ({ email: `person-${i}@example.com` })],
    ['AUTH-62', 'e-mail', 'EMAIL_TAKEN', (i: number) => ({ slug: `loja-${i}` })],
  ])(
    '%s creates one store when several ask for the same %s at the same time',
    async (_id, _field, code, changes) => {
      const attempts = Array.from({ length: 5 }, (_, i) => signUp(changes(i)));

      const answers = await Promise.all(attempts);

      const refused = answers.filter(({ status }) => status !== 201);
      expect(refused).toHaveLength(4);
      for (const answer of refused) expect(answer).toMatchObject({ status: 409, body: { code } });
      expect(await countRows()).toEqual([1, 1, 1, 1]);
    },
  );

  it.each(TABLES)('AUTH-10 leaves nothing behind when writing to %s fails', async (table) => {
    await api.database.query(
      'florize_migrator',
      `CREATE TRIGGER fail BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION fail()`,
    );
    try {
      const answer = await signUp();

      expect(answer).toMatchObject({ status: 500, body: { code: 'INTERNAL_ERROR' } });
      expect(answer.setCookie).toBeNull();
    } finally {
      await api.database.query('florize_migrator', `DROP TRIGGER fail ON ${table}`);
    }
    expect(await countRows()).toEqual([0, 0, 0, 0]);
    expect(api.app.rawLogs()).not.toContain('store created');
  });

  it('AUTH-08 stores the e-mail in lower case and without the spaces around it', async () => {
    await signUp({ email: '  Marina.Lopes@Example.COM ' });

    expect(await api.service.client.user.findFirst()).toMatchObject({
      email: 'marina.lopes@example.com',
    });
  });

  it('AUTH-12 stores the password only as an Argon2id hash, and answers with neither', async () => {
    const answer = await signUp();

    const [user] = await api.database.query('florize_app', 'SELECT * FROM users');
    expect(user?.password_hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(JSON.stringify(user)).not.toContain(VALID.password);
    expect(JSON.stringify(answer)).not.toMatch(/girassol|argon2id/);
  });

  it('AUTH-54 keeps the spaces of the password, also the ones around it', async () => {
    await signUp({ password: ' girassol  amarelo ' });

    expect((await signIn('girassol  amarelo')).status).toBe(401);
    expect((await signIn(' girassol amarelo ')).status).toBe(401);
    expect((await signIn(' girassol  amarelo ')).status).toBe(204);
  });

  it('AUTH-58 records the new store with nothing personal', async () => {
    const { setCookie } = await signUp();
    await signUp();
    await signUp({ email: 'marina' });

    const record = await api.app.waitForLog(({ msg }) => msg === 'store created');
    const [membership] = await api.service.client.membership.findMany();
    expect(record).toMatchObject({
      level: 'info',
      tenantId: membership?.tenantId,
      userId: membership?.userId,
      correlationId: expect.any(String),
    });
    await vi.waitFor(() =>
      expect(api.app.logs().filter(({ msg }) => msg === 'request completed')).toHaveLength(3),
    );
    const token = COOKIE.exec(setCookie ?? '')?.[2];
    expect(token).toHaveLength(43);
    for (const secret of [...Object.values(VALID), 'Marina', token, '$argon2id']) {
      expect(api.app.rawLogs()).not.toContain(secret);
    }
  });

  it('AUTH-32 creates nothing for another site', async () => {
    const answer = await api.send('POST', '/signup', {
      body: VALID,
      headers: { Origin: 'https://other.example' },
    });

    expect(answer).toMatchObject({ status: 403, body: { code: 'INVALID_ORIGIN' } });
    expect(await countRows()).toEqual([0, 0, 0, 0]);
  });

  it('AUTH-56 answers 503 while the database is down', async () => {
    await api.database.shutDown();
    try {
      expect(await signUp()).toMatchObject({
        status: 503,
        body: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
      });
    } finally {
      await api.database.startAgain();
    }
    await vi.waitFor(async () => expect((await signUp()).status).toBe(201), {
      timeout: 20_000,
      interval: 200,
    });
  }, 60_000);
});
