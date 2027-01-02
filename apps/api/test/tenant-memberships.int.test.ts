import { Module, type INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getViolatedConstraint } from '../src/shared/database/database-errors.js';
import { ActiveDeliveryAreasModule } from '../src/scheduling/index.js';
import { DatabaseModule } from '../src/shared/database/database.module.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { MembershipsService, StoresService, TenantsModule } from '../src/tenants/index.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

describe('memberships', () => {
  let database: TestDatabase;
  let app: INestApplicationContext;
  let service: DatabaseService;
  let memberships: MembershipsService;
  let marina: string;
  let ana: string;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));

    const env = loadTestEnv({ DATABASE_URL: database.url('florize_app') });
    @Module({ imports: [DatabaseModule.forRoot(env), ActiveDeliveryAreasModule, TenantsModule] })
    class TestModule {}

    app = await NestFactory.createApplicationContext(TestModule, { logger: false });
    service = app.get(DatabaseService);
    memberships = app.get(MembershipsService);
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    marina = await createAccount('marina@example.com');
    ana = await createAccount('ana@example.com');
  });

  afterAll(async () => {
    await app?.close();
    await database?.stop();
  });

  async function createAccount(email: string) {
    const data = { name: 'Marina Lopes', email, passwordHash: 'hash' };
    return (await service.client.user.create({ data })).id;
  }

  async function createStore(slug: string, ownerId: string) {
    const store = { name: `Loja ${slug}`, slug, ownerId };
    return (await service.inTransaction((tx) => app.get(StoresService).create(tx, store))).id;
  }

  const addStaff = (tenantId: string, userId: string) =>
    service.client.membership.create({ data: { tenantId, userId, role: 'staff' } });

  /** The application has no permission to change a membership yet. */
  const change = (userId: string, assignment: string) =>
    database.query('florize_migrator', `UPDATE memberships SET ${assignment} WHERE user_id = $1`, [
      userId,
    ]);

  it('AUTH-34 finds the store and the role of the active membership of each account', async () => {
    const casa = await createStore('casa', marina);
    const jardim = await createStore('jardim', ana);
    const bia = await createAccount('bia@example.com');
    await addStaff(casa, bia);

    expect(await memberships.findActive(marina)).toEqual({ tenantId: casa, role: 'owner' });
    expect(await memberships.findActive(ana)).toEqual({ tenantId: jardim, role: 'owner' });
    expect(await memberships.findActive(bia)).toEqual({ tenantId: casa, role: 'staff' });
  });

  it('AUTH-63 finds nothing for an account without a store', async () => {
    await createStore('casa', marina);

    expect(await memberships.findActive(ana)).toBeNull();
  });

  it('AUTH-43 finds the new role as soon as it changes', async () => {
    const casa = await createStore('casa', marina);
    await addStaff(casa, ana);
    expect(await memberships.findActive(ana)).toEqual({ tenantId: casa, role: 'staff' });

    await change(ana, `role = 'owner'`);

    expect(await memberships.findActive(ana)).toEqual({ tenantId: casa, role: 'owner' });
  });

  it('AUTH-44 does not find a revoked membership, only the one that came after it', async () => {
    await addStaff(await createStore('casa', marina), ana);

    await change(ana, 'revoked_at = now()');
    expect(await memberships.findActive(ana)).toBeNull();

    const jardim = await createStore('jardim', ana);
    expect(await memberships.findActive(ana)).toEqual({ tenantId: jardim, role: 'owner' });
  });

  it('AUTH-71 leaves one active membership when an account gets several at the same time', async () => {
    const casa = await createStore('casa', marina);

    const results = await Promise.allSettled([
      addStaff(casa, ana),
      ...Array.from({ length: 9 }, (_, index) => createStore(`loja-${index}`, ana)),
    ]);

    const refused = results.filter((result) => result.status === 'rejected');
    expect(refused).toHaveLength(9);
    for (const { reason } of refused) {
      expect(getViolatedConstraint(reason)).toBe('memberships_one_active_idx');
    }
    expect(await service.client.membership.count({ where: { userId: ana } })).toBe(1);
  });

  it('AUTH-48 finds the name, the address and the current owner of a store', async () => {
    const casa = await createStore('casa', marina);
    await createStore('jardim', ana);
    await addStaff(casa, await createAccount('bia@example.com'));
    expect(await memberships.findStore(casa)).toEqual({
      name: 'Loja casa',
      slug: 'casa',
      timezone: 'America/Sao_Paulo',
      isPublished: false,
      ownerId: marina,
    });

    await change(marina, 'revoked_at = now()');
    const carla = await createAccount('carla@example.com');
    await service.client.membership.create({
      data: { tenantId: casa, userId: carla, role: 'owner' },
    });

    expect(await memberships.findStore(casa)).toMatchObject({ ownerId: carla });
  });
});
