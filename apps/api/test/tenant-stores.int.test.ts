import { Module, type INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getViolatedConstraint } from '../src/shared/database/database-errors.js';
import { ActiveDeliveryAreasModule } from '../src/scheduling/index.js';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { StoresService, TenantsModule } from '../src/tenants/index.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

describe('stores', () => {
  let database: TestDatabase;
  let app: INestApplicationContext;
  let service: DatabaseService;
  let stores: StoresService;
  let ownerId: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));

    const env = loadTestEnv({ DATABASE_URL: database.url('florize_app') });
    @Module({ imports: [DatabaseModule.forRoot(env), ActiveDeliveryAreasModule, TenantsModule] })
    class TestModule {}

    app = await NestFactory.createApplicationContext(TestModule, { logger: false });
    service = app.get(DatabaseService);
    stores = app.get(StoresService);
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    ownerId = await createAccount('marina@example.com');
  });

  afterAll(async () => {
    await app?.close();
    await database?.stop();
  });

  async function createAccount(email: string) {
    const data = { name: 'Marina Lopes', email, passwordHash: 'hash' };
    return (await service.client.user.create({ data })).id;
  }

  const create = (slug: string, owner = ownerId) =>
    service.inTransaction((tx) =>
      stores.create(tx, { name: 'Casa das Flores', slug, ownerId: owner }),
    );

  const publish = (slug: string) =>
    database.query(
      'florize_migrator',
      `UPDATE tenants SET is_published = true, phone = '41900000210', pickup_address = 'Rua A, 1'
       WHERE slug = $1`,
      [slug],
    );

  it('AUTH-03 creates the store and the active membership of its owner', async () => {
    const { id } = await create('casa-das-flores');

    expect(await service.client.tenant.findMany({ include: { memberships: true } })).toEqual([
      expect.objectContaining({
        id,
        name: 'Casa das Flores',
        slug: 'casa-das-flores',
        memberships: [
          {
            tenantId: id,
            userId: ownerId,
            role: 'owner',
            createdAt: expect.any(Date),
            revokedAt: null,
          },
        ],
      }),
    ]);
  });

  it('AUTH-04 creates the store with the initial values', async () => {
    const { id } = await create('casa-das-flores');

    expect(await service.client.tenant.findUnique({ where: { id } })).toMatchObject({
      timezone: 'America/Sao_Paulo',
      minLeadHours: 2,
      maxAdvanceDays: 30,
      isPickupEnabled: true,
      isPublished: false,
      phone: null,
    });
  });

  it('AUTH-10 leaves neither store nor membership when the received transaction fails', async () => {
    const failure = new Error('a later step failed');

    const result = service.inTransaction(async (tx) => {
      await stores.create(tx, { name: 'Casa das Flores', slug: 'casa-das-flores', ownerId });
      expect(await tx.client.membership.count()).toBe(1);
      throw failure;
    });

    await expect(result).rejects.toBe(failure);
    expect(await service.client.tenant.count()).toBe(0);
    expect(await service.client.membership.count()).toBe(0);
  });

  it('AUTH-71 leaves no store without an owner when the account already has a store', async () => {
    await create('casa-das-flores');

    const error: unknown = await create('outra-loja').catch((reason: unknown) => reason);

    expect(getViolatedConstraint(error)).toBe('memberships_one_active_idx');
    expect(await service.client.tenant.count()).toBe(1);
  });

  it('AUTH-42 finds a published store by its address', async () => {
    const casa = await create('casa-das-flores');
    const jardim = await create('jardim', await createAccount('ana@example.com'));
    await publish('casa-das-flores');
    await publish('jardim');

    expect(await stores.findPublishedBySlug('casa-das-flores')).toEqual({ tenantId: casa.id });
    expect(await stores.findPublishedBySlug('jardim')).toEqual({ tenantId: jardim.id });
  });

  it('AUTH-42 finds nothing for a store that is not published or does not exist', async () => {
    await create('casa-das-flores');

    expect(await stores.findPublishedBySlug('casa-das-flores')).toBeNull();
    expect(await stores.findPublishedBySlug('nao-existe')).toBeNull();
  });

  it.each(['', 'casa das flores', 'casa\0'])(
    'AUTH-42 finds nothing for an address that no store can have: %j',
    async (slug) => {
      expect(await stores.findPublishedBySlug(slug)).toBeNull();
    },
  );
});
