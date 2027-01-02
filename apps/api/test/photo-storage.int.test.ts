import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { S3PhotoStorage } from '../src/shared/photos/s3-photo-storage.js';
import { startSeaweedfs, STORAGE_CREDENTIALS, type TestStorage } from './seaweedfs.js';
import { loadTestEnv } from './test-env.js';

/** 10 MB, the largest photo that the product accepts. */
const LARGEST = 10_485_760;
const HOUR_MS = 3_600_000;

const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('base64');

describe('photo storage', () => {
  let server: TestStorage;
  let storage: S3PhotoStorage;
  /** The address of the browser, another name for the same server. */
  let publicEndpoint: string;

  beforeAll(async () => {
    for (const [name, value] of Object.entries(STORAGE_CREDENTIALS)) vi.stubEnv(name, value);
    server = await startSeaweedfs();
    publicEndpoint = server.env.S3_ENDPOINT.replace('127.0.0.1', 'localhost');
    storage = new S3PhotoStorage(
      loadTestEnv({
        DATABASE_URL: 'postgresql://florize_app:test@localhost:1/florize',
        ...server.env,
        S3_PUBLIC_ENDPOINT: publicEndpoint,
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await server?.stop();
  });

  /** Asks to send this file, as a JPG. */
  async function authorize(file: Buffer, key: string = randomUUID()) {
    const url = await storage.authorizeUpload(key, {
      contentType: 'image/jpeg',
      size: file.length,
      sha256: sha256(file),
    });
    return { key, url, headers: uploadHeaders(file) };
  }

  const uploadHeaders = (file: Buffer) => ({
    'Content-Type': 'image/jpeg',
    'x-amz-checksum-sha256': sha256(file),
  });

  /** What the browser does. */
  const put = (url: string, headers: Record<string, string>, body: Buffer) =>
    fetch(url, { method: 'PUT', headers, body: new Uint8Array(body) });

  async function upload(file: Buffer) {
    const { key, url, headers } = await authorize(file);
    expect((await put(url, headers, file)).status).toBe(200);
    return key;
  }

  it('PROD-19 accepts the authorized upload of a file of 10 MB', async () => {
    const file = randomBytes(LARGEST);
    const { key, url, headers } = await authorize(file);

    expect(url.startsWith(`${publicEndpoint}/test-photos/${key}?`), url).toBe(true);
    expect((await put(url, headers, file)).status).toBe(200);
    expect(await storage.readStart(key, LARGEST + 1)).toHaveLength(LARGEST);
  });

  const AUTHORIZED = Buffer.from('the file that was authorized');

  it.each([
    ['another file of the same size', Buffer.from('THE FILE THAT WAS AUTHORIZED'), {}, 400],
    ['another size', Buffer.from('a shorter file'), {}, 403],
    ['another type', AUTHORIZED, { 'Content-Type': 'image/png' }, 403],
    [
      'another SHA-256',
      AUTHORIZED,
      { 'x-amz-checksum-sha256': sha256(Buffer.from('another')) },
      403,
    ],
  ])('PROD-28 refuses %s', async (_case, body, changed, status) => {
    const { key, url, headers } = await authorize(AUTHORIZED);

    const answer = await put(url, { ...headers, ...changed }, body);

    expect(answer.status).toBe(status);
    expect(await storage.readStart(key, 8)).toBeNull();
  });

  it('PROD-28 refuses an authorization after its five minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() - 301_000 });
    const { url, headers } = await authorize(AUTHORIZED);
    vi.useRealTimers();

    expect((await put(url, headers, AUTHORIZED)).status).toBe(403);
  });

  it('PROD-28 refuses an upload without a signature', async () => {
    const { url, headers } = await authorize(AUTHORIZED);

    const unsigned = url.slice(0, url.indexOf('?'));

    expect((await put(unsigned, headers, AUTHORIZED)).status).toBe(403);
  });

  it('PROD-22 reads the first bytes of a file', async () => {
    const key = await upload(AUTHORIZED);

    expect(Buffer.from((await storage.readStart(key, 8))!)).toEqual(AUTHORIZED.subarray(0, 8));
  });

  it('PROD-22 reads nothing where there is no file', async () => {
    expect(await storage.readStart(`${randomUUID()}/${randomUUID()}`, 8)).toBeNull();
  });

  it('PROD-25 gives up within 7 seconds when the storage does not answer', async () => {
    await server.freeze();
    try {
      const start = performance.now();

      await expect(storage.readStart(randomUUID(), 8)).rejects.toThrow();

      expect(performance.now() - start).toBeLessThan(7_000);
    } finally {
      await server.unfreeze();
    }
  });

  it('PROD-29 keeps the address of a photo within the same hour, and changes it after', async () => {
    const key = await upload(AUTHORIZED);
    const hour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
    const urlAt = async (time: number) => {
      vi.useFakeTimers({ toFake: ['Date'], now: time });
      const url = await storage.getUrl(key);
      vi.useRealTimers();
      return url;
    };

    const first = await urlAt(hour + 1_000);

    expect(await urlAt(hour + HOUR_MS - 1_000)).toBe(first);
    expect(await urlAt(hour + HOUR_MS)).not.toBe(first);
    expect(new URL(first).searchParams.get('X-Amz-Expires')).toBe('7200');
    expect(first.startsWith(`${publicEndpoint}/test-photos/`), first).toBe(true);
    const answer = await fetch(first);
    expect(answer.status).toBe(200);
    expect(Buffer.from(await answer.arrayBuffer())).toEqual(AUTHORIZED);
  });

  it('PROD-29 refuses to show a photo without a signature', async () => {
    const key = await upload(AUTHORIZED);

    const url = await storage.getUrl(key);

    expect((await fetch(url.slice(0, url.indexOf('?')))).status).toBe(403);
  });
});
