import { randomUUID } from 'node:crypto';
import { expect, vi } from 'vitest';
import type { TenantTransaction } from '../src/shared/database/database.service.js';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

export interface AreaRow {
  id?: string;
  name?: string;
  cepStart?: number;
  cepEnd?: number;
  feeCents?: number;
  isActive?: boolean;
}

/** The whole api with its database, and two stores with their people. */
export class AreasApi {
  stores!: TwoStores;
  owner!: Person;
  staff!: Person;
  ownerOfB!: Person;

  private constructor(readonly api: StoreApi) {}

  static async start(variables: NodeJS.ProcessEnv = {}): Promise<AreasApi> {
    return new AreasApi(await StoreApi.start([], variables));
  }

  /** Empties the database and creates the two stores again. */
  async reset(): Promise<void> {
    await this.api.database.query('florize_migrator', 'TRUNCATE tenants, users CASCADE');
    this.stores = await createTwoStores(this.api.service);
    const { a, b } = this.stores;
    this.owner = await this.api.signUp('Marina Lopes', { tenantId: a, role: 'owner' });
    this.staff = await this.api.signUp('Tiago Reis', { tenantId: a, role: 'staff' });
    this.ownerOfB = await this.api.signUp('Bruna Alves', { tenantId: b, role: 'owner' });
    this.api.app.clearLogs();
  }

  /** An area straight in the database: Batel, unless the test says otherwise. */
  async addArea(row: AreaRow = {}, tenantId = this.stores.a): Promise<string> {
    const { id = randomUUID(), name = 'Batel', isActive = true, feeCents = 1800 } = row;
    const { cepStart = 80420000, cepEnd = 80440999 } = row;
    await this.api.database.queryAsSuperuser(
      `INSERT INTO delivery_zones (tenant_id, id, name, cep_start, cep_end, fee_cents, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [tenantId, id, name, cepStart, cepEnd, feeCents, isActive],
    );
    return id;
  }

  /** The areas of a store as the database keeps them, in the order of registration. */
  rows(tenantId = this.stores.a) {
    return this.api.database.queryAsSuperuser<{ id: string; area: string; is_active: boolean }>(
      `SELECT id, name || ' ' || cep_start || '-' || cep_end || ' ' || fee_cents AS area, is_active
       FROM delivery_zones WHERE tenant_id = $1 ORDER BY created_at, id`,
      [tenantId],
    );
  }

  create(body: object, person: Person | null = this.owner) {
    return this.api.send('POST', '/store/areas', { cookie: person?.cookie, body });
  }

  update(id: string, body: object, person: Person | null = this.owner) {
    return this.api.send('PUT', `/store/areas/${id}`, { cookie: person?.cookie, body });
  }

  turn(id: string, isActive: unknown, person: Person | null = this.owner) {
    const options = { cookie: person?.cookie, body: { isActive } };
    return this.api.send('PUT', `/store/areas/${id}/active`, options);
  }

  read(id: string, person: Person | null = this.owner) {
    return this.api.send('GET', `/store/areas/${id}`, { cookie: person?.cookie });
  }

  list(query = '', person: Person | null = this.owner) {
    return this.api.send('GET', `/store/areas${query}`, { cookie: person?.cookie });
  }

  /** The test of a CEP in the panel. */
  lookup(cep: string, person: Person | null = this.owner) {
    const path = `/store/areas/lookup?cep=${encodeURIComponent(cep)}`;
    return this.api.send('GET', path, { cookie: person?.cookie });
  }

  /** The same question, asked by anyone at the storefront. */
  ask(cep: string, slug = 'loja-a') {
    return this.api.send('GET', `/stores/${slug}/delivery?cep=${encodeURIComponent(cep)}`);
  }

  pickup(person: Person | null = this.owner) {
    return this.api.send('GET', '/store/pickup', { cookie: person?.cookie });
  }

  turnPickup(isEnabled: unknown, person: Person | null = this.owner) {
    const options = { cookie: person?.cookie, body: { isEnabled } };
    return this.api.send('PUT', '/store/pickup', options);
  }

  /** A store that may be published, unless the test says otherwise. */
  async setStore(changes: Record<string, unknown>, tenantId = this.stores.a): Promise<void> {
    const data = { phone: '41900000210', pickupAddress: 'Rua das Camélias, 210', ...changes };
    await this.api.service.client.tenant.update({ where: { id: tenantId }, data });
  }

  readStore(tenantId = this.stores.a) {
    return this.api.service.client.tenant.findUniqueOrThrow({ where: { id: tenantId } });
  }

  publish(isPublished = true, person: Person = this.owner) {
    const options = { cookie: person.cookie, body: { isPublished } };
    return this.api.send('PUT', '/store/publication', options);
  }

  /**
   * Holds a transaction of store A before its end, sends the change, waits until the database
   * shows it waiting for that transaction, and then confirms it. It fails when the change does
   * not wait.
   */
  async whileHolding<Answer>(
    work: (tx: TenantTransaction) => Promise<unknown>,
    change: () => Promise<Answer>,
  ): Promise<Answer> {
    let confirm!: () => void;
    const confirmation = new Promise<void>((resolve) => (confirm = resolve));
    let done!: () => void;
    const worked = new Promise<void>((resolve) => (done = resolve));
    const held = this.api.service.withTenant(this.stores.a, async (tx) => {
      await work(tx);
      done();
      await confirmation;
    });
    await Promise.race([worked, held]);

    const answer = change();
    try {
      await vi.waitFor(async () => {
        const waiting = await this.api.database.queryAsSuperuser(
          'SELECT 1 FROM pg_locks WHERE NOT granted',
        );
        expect(waiting, 'the change is not waiting').toHaveLength(1);
      });
    } finally {
      confirm();
      await held;
    }
    return answer;
  }

  /** What a change of the store does first: other changes of it wait. */
  lockStore({ client, tenantId }: TenantTransaction): Promise<unknown> {
    return client.$queryRaw`SELECT 1 FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
  }
}
