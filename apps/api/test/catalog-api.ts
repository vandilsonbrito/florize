import { createHash } from 'node:crypto';
import { expect, vi } from 'vitest';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from './seaweedfs.js';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

/** The beginning of a JPG and of a PNG, followed by anything: the api looks only at it. */
export const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]);
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

export const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('base64');

export interface Authorization {
  id: string;
  url: string;
  headers: Record<string, string>;
}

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

  authorizePhoto(body: unknown, person: Person | null = this.owner) {
    return this.api.send('POST', '/product-photos', { cookie: person?.cookie, body });
  }

  /** Authorizes and sends a file, as the screen does, and returns the id of the photo. */
  async uploadPhoto(file = JPG, person = this.owner): Promise<string> {
    const body = { contentType: 'image/jpeg', size: file.length, sha256: sha256(file) };
    const { id, url, headers } = (await this.authorizePhoto(body, person)).body as Authorization;
    const answer = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(file) });
    expect(answer.status).toBe(200);
    return id;
  }
}
