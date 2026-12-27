import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { expect, vi } from 'vitest';
import { StoreApi } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

// A Saturday at 12h in São Paulo, and the Saturday after it.
export const NOW = new Date('2027-01-02T15:00:00.000Z');
export const DATE = '2027-01-09';

/** What the database keeps of the purchases of a store. */
export interface Kept {
  orders: number;
  items: number;
  history: number;
  links: number;
  tasks: number;
  /** The last number given to an order. */
  lastCode: number | null;
  /** The places taken in the records of the dates. */
  reserved: number;
}

export const NOTHING: Kept = {
  orders: 0,
  items: 0,
  history: 0,
  links: 0,
  tasks: 0,
  lastCode: null,
  reserved: 0,
};

/** The whole api with its database, and two published stores ready to sell. */
export class OrdersApi {
  stores!: TwoStores;
  /** Of store A: the time of Saturday, its bouquet and its basket. */
  windowId!: string;
  bouquet!: string;
  basket!: string;
  private addresses = 0;

  private constructor(readonly api: StoreApi) {}

  static async start(): Promise<OrdersApi> {
    return new OrdersApi(await StoreApi.start());
  }

  newAddress(): string {
    this.addresses += 1;
    return `10.0.${this.addresses >> 8}.${this.addresses % 256}`;
  }

  async reset(): Promise<void> {
    await this.query('TRUNCATE tenants, users, outbox_messages CASCADE');
    this.stores = await createTwoStores(this.api.service);
    const { a, b } = this.stores;
    for (const tenantId of [a, b]) await this.openStore(tenantId);
    this.windowId = await this.addWindow(a);
    this.bouquet = await this.addProduct(a, 'Buquê', 15400);
    this.basket = await this.addProduct(a, 'Cesta', 8990);
    this.api.app.clearLogs();
  }

  /** A delivery of two bouquets to another person, unless the test says otherwise. */
  purchase(changes: Record<string, unknown> = {}) {
    return {
      items: [this.line()],
      slot: { windowId: this.windowId, date: DATE },
      fulfillment: 'delivery',
      seenFeeCents: 1800,
      buyer: { name: 'Rafael Nogueira', email: 'rafael@exemplo.com', phone: '41900000142' },
      recipient: { name: 'Célia Nogueira', phone: null },
      address: {
        cep: '80420000',
        street: 'Rua Fictícia',
        number: '85',
        complement: null,
        neighborhood: 'Batel',
        city: 'Curitiba',
      },
      ...changes,
    };
  }

  pickup(changes: Record<string, unknown> = {}) {
    return this.purchase({ fulfillment: 'pickup', seenFeeCents: 0, address: null, ...changes });
  }

  line(changes: Record<string, unknown> = {}) {
    const line = { productId: this.bouquet, quantity: 2, message: null, seenPriceCents: 15400 };
    return { ...line, ...changes };
  }

  /**
   * Sends a purchase as the web does, with a new key unless the test gives one. Each one comes
   * from an address of its own, so that the limit of one does not reach the other tests.
   */
  buy(
    purchase: object = this.purchase(),
    { key = randomUUID() as string, slug = 'loja-a', ip = this.newAddress() } = {},
  ) {
    const headers = { 'Idempotency-Key': key, 'X-Forwarded-For': ip };
    return this.api.send('POST', `/stores/${slug}/orders`, { body: purchase, headers });
  }

  /**
   * Sends the changes while no record of a date can be written, and lets them go only when all
   * are waiting. So they all start before any of them is saved.
   */
  async together<T>(changes: (() => Promise<T>)[]): Promise<T[]> {
    const client = new Client({ connectionString: this.api.database.container.getConnectionUri() });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE capacity_slots IN EXCLUSIVE MODE');
      const answers = Promise.all(changes.map((change) => change()));
      await vi.waitFor(async () => {
        const waiting = await this.query('SELECT 1 FROM pg_locks WHERE NOT granted');
        expect(waiting).toHaveLength(changes.length);
      });
      await client.query('COMMIT');
      return await answers;
    } finally {
      await client.end();
    }
  }

  /** Runs one statement as the superuser, whom no policy hides anything from. */
  query<Row extends object>(sql: string, values: unknown[] = []): Promise<Row[]> {
    return this.api.database.queryAsSuperuser<Row>(sql, values);
  }

  async kept(tenantId = this.stores.a): Promise<Kept> {
    const count = (table: string) => `(SELECT count(*)::int FROM ${table} WHERE tenant_id = $1) AS`;
    const [kept] = await this.query<Kept>(
      `SELECT ${count('orders')} orders, ${count('order_items')} items,
              ${count('order_status_history')} history, ${count('order_links')} links,
              ${count('outbox_messages')} tasks,
              (SELECT last_code FROM order_counters WHERE tenant_id = $1) AS "lastCode",
              (SELECT coalesce(sum(reserved_units), 0)::int FROM capacity_slots
               WHERE tenant_id = $1) AS reserved`,
      [tenantId],
    );
    return kept!;
  }

  async addProduct(tenantId: string, name: string, priceCents: number): Promise<string> {
    const id = randomUUID();
    await this.query(
      `INSERT INTO products (tenant_id, id, name, search_name, price_cents, is_available)
       VALUES ($1, $2, $3, lower($3), $4, true)`,
      [tenantId, id, name, priceCents],
    );
    return id;
  }

  /** Saturday from 8h to 12h. */
  async addWindow(tenantId: string, capacity = 10): Promise<string> {
    const id = randomUUID();
    await this.query(
      `INSERT INTO schedule_windows (tenant_id, id, weekday, starts_at, ends_at, capacity_units)
       VALUES ($1, $2, 6, '08:00', '12:00', $3)`,
      [tenantId, id, capacity],
    );
    return id;
  }

  setCapacity(capacity: number) {
    return this.query('UPDATE schedule_windows SET capacity_units = $2 WHERE id = $1', [
      this.windowId,
      capacity,
    ]);
  }

  /** Published, with pickup, and delivering to Batel for R$ 18,00. */
  private async openStore(tenantId: string): Promise<void> {
    await this.query(
      `UPDATE tenants SET phone = '41900000210', pickup_address = 'Rua das Camélias, 210',
         is_published = true WHERE id = $1`,
      [tenantId],
    );
    await this.query(
      `INSERT INTO delivery_zones (tenant_id, id, name, cep_start, cep_end, fee_cents, is_active)
       VALUES ($1, $2, 'Batel', 80420000, 80440999, 1800, true)`,
      [tenantId, randomUUID()],
    );
  }
}
