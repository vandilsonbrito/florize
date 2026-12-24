import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { loadEnv } from '../src/shared/config/env.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const UP = { status: 200, body: '{"status":"ok","database":"up"}' };
const DOWN = { status: 503, body: '{"status":"unavailable","database":"down"}' };
const LIMIT_MS = 5_000;

describe('GET /api/v1/health', () => {
  let database: TestDatabase;
  let api: TestApp;

  beforeAll(async () => {
    database = await startPostgres();
    api = await startHttpApp(
      AppModule.forRoot(loadEnv({ DATABASE_URL: database.url('florize_app') })),
    );
  });

  afterAll(async () => {
    await api?.app.close();
    await database?.stop();
  });

  async function checkHealth() {
    const start = performance.now();
    const response = await fetch(`${api.url}/api/v1/health`);
    const body = await response.text();
    return { answer: { status: response.status, body }, elapsedMs: performance.now() - start };
  }

  async function waitUntilUp() {
    const deadline = Date.now() + 20_000;
    for (;;) {
      const { answer } = await checkHealth();
      if (answer.status === 200 || Date.now() > deadline) return answer;
      await sleep(200);
    }
  }

  it('FUND-28 answers 200 while the database responds', async () => {
    expect((await checkHealth()).answer.status).toBe(200);
  });

  it('FUND-31 answers a request that has no credentials', async () => {
    const response = await fetch(`${api.url}/api/v1/health`, { credentials: 'omit' });

    expect(response.status).toBe(200);
    expect(response.headers.get('WWW-Authenticate')).toBeNull();
  });

  it('FUND-32 tells only the status of the api and of the database when both are up', async () => {
    expect((await checkHealth()).answer).toEqual(UP);
  });

  describe.each([
    ['frozen', () => database.freeze(), () => database.unfreeze()],
    ['stopped', () => database.shutDown(), () => database.startAgain()],
  ])('with the database %s', (_state, breakDatabase, repairDatabase) => {
    let concurrent: Awaited<ReturnType<typeof checkHealth>>[];
    let afterRepair: Awaited<ReturnType<typeof waitUntilUp>>;

    beforeAll(async () => {
      // Leaves an open connection behind, as in an api that was already working.
      expect((await checkHealth()).answer).toEqual(UP);
      await breakDatabase();
      try {
        // More than the 10 connections of the pool, so that some requests wait for one.
        concurrent = await Promise.all(Array.from({ length: 15 }, checkHealth));
        // By now the open connections were discarded, so this one starts from zero.
        concurrent.push(await checkHealth());
      } finally {
        await repairDatabase();
      }
      afterRepair = await waitUntilUp();
    });

    it('FUND-29 answers 503 within 5 seconds', () => {
      expect(concurrent).toHaveLength(16);
      for (const { answer, elapsedMs } of concurrent) {
        expect(answer.status).toBe(503);
        expect(elapsedMs).toBeLessThan(LIMIT_MS);
      }
    });

    it('FUND-32 tells only the status of the api and of the database', () => {
      for (const { answer } of concurrent) expect(answer).toEqual(DOWN);
    });

    it('FUND-30 answers 200 again when the database is back, without restarting the api', () => {
      expect(afterRepair).toEqual(UP);
    });
  });
});
