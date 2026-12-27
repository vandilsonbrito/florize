import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OrderProductsService } from '../src/catalog/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { CatalogApi } from './catalog-api.js';
import { loadTestEnv } from './test-env.js';

describe('products of an order', () => {
  let catalog: CatalogApi;
  let orderProducts: OrderProductsService;

  beforeAll(async () => {
    catalog = await CatalogApi.start();
    orderProducts = catalog.api.app.app.get(OrderProductsService);
  });

  beforeEach(async () => {
    await catalog.reset();
  });

  afterAll(async () => {
    await catalog?.stop();
  });

  async function createProduct(tenantId: string, name: string, changes = '') {
    const id = randomUUID();
    await catalog.asSuperuser(async (client) => {
      await client.query(
        `INSERT INTO products (tenant_id, id, name, search_name, price_cents, is_available)
         VALUES ($1, $2, $3, lower($3), 15400, true)`,
        [tenantId, id, name],
      );
      if (changes) await client.query(`UPDATE products SET ${changes} WHERE id = $1`, [id]);
    });
    return id;
  }

  const read = (ids: string[], service = catalog.api.service) =>
    service.withTenant(catalog.stores.a, (tx) => orderProducts.read(tx, ids));

  it('CHEC-24 gives the name, the price and whether each product is on sale', async () => {
    const onSale = await createProduct(catalog.stores.a, 'Buquê');
    const unavailable = await createProduct(catalog.stores.a, 'Cesta', 'is_available = false');
    const archived = await createProduct(
      catalog.stores.a,
      'Vaso',
      'is_available = false, archived_at = now()',
    );

    const products = await read([onSale, unavailable, archived]);

    expect(products).toHaveLength(3);
    expect(products).toEqual(
      expect.arrayContaining([
        { id: onSale, name: 'Buquê', priceCents: 15400, isOnSale: true },
        { id: unavailable, name: 'Cesta', priceCents: 15400, isOnSale: false },
        { id: archived, name: 'Vaso', priceCents: 15400, isOnSale: false },
      ]),
    );
  });

  it('CHEC-24 reads a product asked for twice once', async () => {
    const id = await createProduct(catalog.stores.a, 'Buquê');

    expect(await read([id, id])).toMatchObject([{ id }]);
  });

  it('RN-01 answers the product of another store, or none, as not found', async () => {
    const mine = await createProduct(catalog.stores.a, 'Buquê');
    const ofB = await createProduct(catalog.stores.b, 'Orquídea');

    for (const id of [ofB, randomUUID()]) {
      await expect(read([mine, id])).rejects.toMatchObject({ code: 'NOT_FOUND' });
    }
  });

  it('RN-01 keeps the stores apart even where row-level security does not apply', async () => {
    const ofB = await createProduct(catalog.stores.b, 'Orquídea');
    const url = catalog.api.database.container.getConnectionUri();
    const unprotected = new DatabaseService(loadTestEnv({ DATABASE_URL: url }));
    try {
      await expect(read([ofB], unprotected)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    } finally {
      await unprotected.onApplicationShutdown();
    }
  });
});
