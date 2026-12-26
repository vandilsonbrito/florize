import { createHash, randomUUID } from 'node:crypto';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Client } from 'pg';
import { expect, vi } from 'vitest';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from './seaweedfs.js';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

/** The beginning of a JPG and of a PNG, followed by anything: the api looks only at it. */
export const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]);
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

export const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('base64');

export interface Product {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
  photos: { id: string; url: string }[];
}

/** Valid data of a product, without photos. */
export const DATA = {
  name: 'Buquê de astromélias',
  description: 'Astromélias em rosa.',
  priceCents: 18900,
  photoIds: [] as string[],
};

export interface UploadAddress {
  url: string;
  headers: Record<string, string>;
}

export interface Authorization extends UploadAddress {
  id: string;
  small: UploadAddress;
}

/** What the screen says of the two files of one photo. */
export const photoFiles = (file: Buffer, small: Buffer = JPG) => ({
  contentType: 'image/jpeg',
  size: file.length,
  sha256: sha256(file),
  small: { size: small.length, sha256: sha256(small) },
});

/** The whole api with its database and its photo storage, and two stores. */
export class CatalogApi {
  stores!: TwoStores;
  owner!: Person;
  staff!: Person;
  ownerOfB!: Person;

  private constructor(
    readonly api: StoreApi,
    readonly storage: TestStorage,
  ) {}

  static async start(): Promise<CatalogApi> {
    for (const [name, value] of Object.entries(STORAGE_CREDENTIALS)) vi.stubEnv(name, value);
    const storage = await startSeaweedfs();
    return new CatalogApi(await StoreApi.start([], storage.env), storage);
  }

  async stop(): Promise<void> {
    vi.unstubAllEnvs();
    await this.api.stop();
    await this.storage.stop();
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

  /** Sends a new product, with an id of its own unless the test gives one. */
  create(changes: object = {}, person: Person | null = this.owner) {
    const body = { id: randomUUID(), ...DATA, ...changes };
    return this.api.send('POST', '/products', { cookie: person?.cookie, body });
  }

  update(id: string, changes: object = {}, person: Person | null = this.owner) {
    const body = { ...DATA, ...changes };
    return this.api.send('PUT', `/products/${id}`, { cookie: person?.cookie, body });
  }

  /** A product already saved, with the number of photos asked. */
  async createProduct(changes: object = {}, photos = 1, person = this.owner): Promise<Product> {
    const photoIds = [];
    for (let i = 0; i < photos; i += 1) photoIds.push(await this.uploadPhoto(JPG, person));
    const answer = await this.create({ photoIds, ...changes }, person);
    expect(answer.status, answer.text).toBe(201);
    return answer.body as Product;
  }

  /** Every row of every table, read by the superuser, whom no policy hides anything from. */
  async snapshot(): Promise<Record<string, string[]>> {
    return this.asSuperuser(async (client) => {
      const { rows: tables } = await client.query<{ tablename: string }>(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
      );
      const snapshot: Record<string, string[]> = {};
      for (const { tablename } of tables) {
        const { rows } = await client.query<{ row: string }>(
          `SELECT to_jsonb(t)::text AS row FROM "${tablename}" t ORDER BY 1`,
        );
        snapshot[tablename] = rows.map(({ row }) => row);
      }
      return snapshot;
    });
  }

  async asSuperuser<T>(work: (client: Client) => Promise<T>): Promise<T> {
    const client = new Client({ connectionString: this.api.database.container.getConnectionUri() });
    await client.connect();
    try {
      return await work(client);
    } finally {
      await client.end();
    }
  }

  read(id: string, person: Person | null = this.owner) {
    return this.api.send('GET', `/products/${id}`, { cookie: person?.cookie });
  }

  setAvailability(id: string, body: unknown, person: Person | null = this.owner) {
    const path = `/products/${id}/availability`;
    return this.api.send('PUT', path, { cookie: person?.cookie, body });
  }

  requestArchive(id: string, person: Person | null = this.owner) {
    return this.api.send('PUT', `/products/${id}/archive`, { cookie: person?.cookie });
  }

  /** Straight in the database, for tests of what comes after. */
  archive(id: string) {
    return this.asSuperuser((client) =>
      client.query('UPDATE products SET archived_at = now(), is_available = false WHERE id = $1', [
        id,
      ]),
    );
  }

  authorizePhoto(body: unknown, person: Person | null = this.owner) {
    return this.api.send('POST', '/product-photos', { cookie: person?.cookie, body });
  }

  /**
   * Authorizes and sends the two files of a photo, as the screen does, and returns its id. A file
   * given as `null` is authorized and never sent.
   */
  async uploadPhoto(
    file: Buffer | null = JPG,
    person = this.owner,
    small: Buffer | null = JPG,
  ): Promise<string> {
    const body = photoFiles(file ?? JPG, small ?? JPG);
    const authorization = (await this.authorizePhoto(body, person)).body as Authorization;
    if (small) await sendFile(authorization.small, small);
    if (file) await sendFile(authorization, file);
    return authorization.id;
  }

  /** Straight in the database, with what the publication rule asks for. */
  publish(tenantId: string) {
    return this.asSuperuser((client) =>
      client.query(
        `UPDATE tenants SET phone = '41900000210', pickup_address = 'Rua das Camélias, 210',
           is_published = true WHERE id = $1`,
        [tenantId],
      ),
    );
  }

  /**
   * Products on sale written straight in the database, with a photo that has no file. `Arranjo 1`
   * is the newest one.
   */
  seedOnSale(tenantId: string, count: number) {
    return this.asSuperuser((client) =>
      client.query(
        `WITH seeded AS (
           INSERT INTO products
             (tenant_id, id, name, search_name, price_cents, is_available, created_at)
           SELECT $1, gen_random_uuid(), 'Arranjo ' || n, 'arranjo ' || n, 100, true,
                  now() - n * interval '1 second'
           FROM generate_series(1, $2::int) AS n
           RETURNING tenant_id, id
         )
         INSERT INTO product_images (tenant_id, id, product_id, s3_key, position)
         SELECT tenant_id, gen_random_uuid(), id, tenant_id || '/' || id, 0 FROM seeded`,
        [tenantId, count],
      ),
    );
  }

  /** Straight in the storage, as if the file had never arrived. */
  async deleteFile(key: string): Promise<void> {
    const { S3_BUCKET, S3_REGION, S3_ENDPOINT } = this.storage.env;
    const client = new S3Client({
      region: S3_REGION,
      endpoint: S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: STORAGE_CREDENTIALS.AWS_ACCESS_KEY_ID,
        secretAccessKey: STORAGE_CREDENTIALS.AWS_SECRET_ACCESS_KEY,
      },
    });
    await client.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
    client.destroy();
  }
}

async function sendFile({ url, headers }: UploadAddress, file: Buffer): Promise<void> {
  const answer = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(file) });
  expect(answer.status).toBe(200);
}
