import { randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { checkSchemaDrift, migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { createTwoStores, expectIsolated, type TwoStores } from './tenant-tables.js';
import { loadTestEnv } from './test-env.js';

const INSUFFICIENT_PRIVILEGE = '42501';
const CHECK_VIOLATION = '23514';
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const ARCHIVED = new Date('2027-05-07T12:00:00Z');

describe('tables of products and photos', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let stores: TwoStores;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    service = new DatabaseService(loadTestEnv({ DATABASE_URL: database.url('florize_app') }));
    stores = await createTwoStores(service);
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  /** Runs one statement as the application, inside the store. */
  async function asStore<Row extends QueryResultRow>(
    tenantId: string,
    sql: string,
    values: unknown[] = [],
  ): Promise<Row[]> {
    const client = new Client({ connectionString: database.url('florize_app') });
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
      const { rows } = await client.query<Row>(sql, values);
      await client.query('COMMIT');
      return rows;
    } finally {
      await client.end();
    }
  }

  async function insert(tenantId: string, table: string, row: Record<string, unknown>) {
    const columns = Object.keys(row);
    await asStore(
      tenantId,
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
      Object.values(row),
    );
  }

  async function createProduct(row = {}, tenantId = stores.a): Promise<string> {
    const id = randomUUID();
    await insert(tenantId, 'products', {
      tenant_id: tenantId,
      id,
      name: 'Buquê de astromélias',
      search_name: 'buque de astromelias',
      price_cents: 18900,
      is_available: true,
      ...row,
    });
    return id;
  }

  async function createImage(row = {}, tenantId = stores.a): Promise<string> {
    const id = randomUUID();
    await insert(tenantId, 'product_images', {
      tenant_id: tenantId,
      id,
      product_id: row && 'product_id' in row ? row.product_id : await createProduct({}, tenantId),
      s3_key: `${tenantId}/${id}`,
      position: 0,
      ...row,
    });
    return id;
  }

  it.each([
    ['PROD-70', 'products_name_ck', 'name', ['a', 'ã'.repeat(80)]],
    ['PROD-70', 'products_description_ck', 'description', [null, 'a', 'ã'.repeat(1000)]],
    ['PROD-70', 'products_price_ck', 'price_cents', [1, 1_000_000]],
  ])('%s accepts the values at the limit of %s', async (_id, _constraint, column, values) => {
    for (const value of values) {
      await expect(createProduct({ [column]: value }), String(value)).resolves.toBeDefined();
    }
  });

  it.each([
    ['PROD-68', 'products_name_ck', 'name', ['', 'a'.repeat(81)]],
    ['PROD-69', 'products_description_ck', 'description', ['', 'a'.repeat(1001)]],
    ['PROD-10', 'products_price_ck', 'price_cents', [0, 1_000_001]],
  ])('%s refuses the values outside %s', async (_id, constraint, column, values) => {
    for (const value of values) {
      await expect(createProduct({ [column]: value }), String(value)).rejects.toMatchObject({
        code: CHECK_VIOLATION,
        constraint,
      });
    }
  });

  it('PROD-35 accepts an archived product only when it is not available', async () => {
    await expect(
      createProduct({ archived_at: ARCHIVED, is_available: false }),
    ).resolves.toBeDefined();
    await expect(createProduct({ archived_at: ARCHIVED })).rejects.toMatchObject({
      code: CHECK_VIOLATION,
      constraint: 'products_archived_ck',
    });
  });

  it('PROD-76 accepts the positions 0 to 5 of a photo, one photo in each', async () => {
    const product_id = await createProduct();
    for (const position of [0, 5]) await createImage({ product_id, position });

    for (const position of [-1, 6]) {
      await expect(createImage({ product_id, position }), String(position)).rejects.toMatchObject({
        code: CHECK_VIOLATION,
        constraint: 'product_images_position_ck',
      });
    }
    await expect(createImage({ product_id, position: 5 })).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
      constraint: 'product_images_product_idx',
    });
  });

  it('PROD-44 refuses a photo that points to a product of another store', async () => {
    const ofB = await createProduct({}, stores.b);

    await expect(createImage({ product_id: ofB })).rejects.toMatchObject({
      code: FOREIGN_KEY_VIOLATION,
    });
  });

  it('PROD-44 shows each store only its own products', async () => {
    await expectIsolated(service, stores, 'products', ({ client, tenantId }) =>
      client.product.create({
        data: {
          tenantId,
          id: randomUUID(),
          name: 'Zínias',
          searchName: 'zinias',
          priceCents: 100,
          isAvailable: false,
        },
      }),
    );
  });

  it('PROD-44 shows each store only its own photos', async () => {
    const products = {
      [stores.a]: await createProduct({}, stores.a),
      [stores.b]: await createProduct({}, stores.b),
    };

    await expectIsolated(service, stores, 'product_images', ({ client, tenantId }) =>
      client.productImage.create({
        data: {
          tenantId,
          id: randomUUID(),
          productId: products[tenantId]!,
          s3Key: `${tenantId}/photo`,
          position: 1,
        },
      }),
    );
  });

  it('PROD-50 does not let the application delete a product', async () => {
    const id = await createProduct();

    await expect(
      asStore(stores.a, 'DELETE FROM products WHERE id = $1', [id]),
    ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
  });

  it.each(['id', 'tenant_id', 'created_at'])(
    'PROD-44 does not let the application change %s of a product',
    async (column) => {
      await createProduct();

      await expect(
        asStore(stores.a, `UPDATE products SET ${column} = ${column}`),
      ).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE });
    },
  );

  it('PROD-35 lets the application change what a product has', async () => {
    const id = await createProduct();

    const changed = await asStore(
      stores.a,
      `UPDATE products SET name = 'Zínias', search_name = 'zinias', description = 'Rosa',
         price_cents = 200, is_available = false, archived_at = $2
       WHERE id = $1 RETURNING id`,
      [id, ARCHIVED],
    );

    expect(changed).toEqual([{ id }]);
  });

  it('PROD-76 lets the application remove a photo, and not change one', async () => {
    const id = await createImage();

    await expect(asStore(stores.a, 'UPDATE product_images SET position = 1')).rejects.toMatchObject(
      { code: INSUFFICIENT_PRIVILEGE },
    );
    const removed = await asStore(
      stores.a,
      'DELETE FROM product_images WHERE id = $1 RETURNING id',
      [id],
    );
    expect(removed).toEqual([{ id }]);
  });

  it('PROD-44 keeps the Prisma schema equal to the migrations', async () => {
    await expect(checkSchemaDrift(database.url('florize_migrator'))).resolves.toBeDefined();
  });
});
