import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionRepository } from '../src/identity/session.repository.js';
import { SessionsService } from '../src/identity/sessions.service.js';
import { loadEnv } from '../src/shared/config/env.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';

const SECOND = 1_000;
const HOUR = 60 * 60 * SECOND;
const DAY = 24 * HOUR;
const START = Date.UTC(2027, 4, 7, 8);
const USER = { id: '0197a1b2-0000-7000-8000-000000000001', name: 'Marina Lopes' };

describe('sessions', () => {
  let database: TestDatabase;
  let service: DatabaseService;
  let sessions: SessionsService;

  beforeAll(async () => {
    database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    await database.query(
      'florize_migrator',
      `INSERT INTO users (id, name, email, password_hash)
       VALUES ('${USER.id}', '${USER.name}', 'marina@example.com', 'unused');
       CREATE TABLE session_updates (at timestamptz);
       CREATE FUNCTION record_update() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS
         'BEGIN INSERT INTO session_updates VALUES (NEW.last_used_at); RETURN NEW; END';
       CREATE TRIGGER record_update AFTER UPDATE ON sessions
         FOR EACH ROW EXECUTE FUNCTION record_update()`,
    );
    service = new DatabaseService(loadEnv({ DATABASE_URL: database.url('florize_app') }));
    sessions = new SessionsService(service, new SessionRepository());
  });

  beforeEach(async () => {
    await database.query('florize_migrator', 'DELETE FROM sessions; DELETE FROM session_updates');
    vi.useFakeTimers({ toFake: ['Date'], now: START });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await service?.onApplicationShutdown();
    await database?.stop();
  });

  const open = async () => (await service.inTransaction((tx) => sessions.open(tx, USER.id))).token;
  const resolveAt = (elapsedMs: number, token: string) => {
    vi.setSystemTime(START + elapsedMs);
    return sessions.resolve(token);
  };
  const readUpdates = async () => {
    const rows = await database.query<{ at: Date }>(
      'florize_migrator',
      'SELECT at FROM session_updates ORDER BY at',
    );
    return rows.map(({ at }) => at.getTime() - START);
  };

  it('AUTH-24 gives a token of 256 bits and stores only its hash', async () => {
    const token = await open();

    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    const [row, ...others] = await database.query('florize_app', 'SELECT * FROM sessions');
    expect(others).toEqual([]);
    expect(row).toEqual({
      id: expect.any(String),
      user_id: USER.id,
      token_hash: createHash('sha256').update(token).digest(),
      created_at: new Date(START),
      last_used_at: new Date(START),
      expires_at: new Date(START + 30 * DAY),
    });
  });

  it('AUTH-24 tells who opened the session, and nobody for an unknown token', async () => {
    const token = await open();

    expect(await sessions.resolve(token)).toEqual({ user: USER });
    expect(await sessions.resolve(`${token.slice(0, -1)}_`)).toBeNull();
    expect(await sessions.resolve('')).toBeNull();
  });

  it('AUTH-25 ends the session at 7 days without use, not one second before', async () => {
    const token = await open();

    expect(await resolveAt(7 * DAY, token)).toBeNull();
    expect(await resolveAt(7 * DAY - SECOND, token)).toEqual({ user: USER });
    // That was a use, so the 7 days began again.
    expect(await resolveAt(14 * DAY - 2 * SECOND, token)).toEqual({ user: USER });
  });

  it('AUTH-26 ends the session at 30 days, even in use, not one second before', async () => {
    const token = await open();
    for (const day of [6, 12, 18, 24, 29]) {
      expect(await resolveAt(day * DAY, token), `day ${day}`).toEqual({ user: USER });
    }

    expect(await resolveAt(30 * DAY, token)).toBeNull();
    expect(await resolveAt(30 * DAY - SECOND, token)).toEqual({ user: USER });
  });

  it('AUTH-27 records the last use at most once an hour', async () => {
    const token = await open();

    for (const elapsed of [SECOND, HOUR - SECOND, HOUR, HOUR + SECOND, 2 * HOUR - SECOND]) {
      expect(await resolveAt(elapsed, token)).toEqual({ user: USER });
    }
    expect(await readUpdates()).toEqual([HOUR]);

    await resolveAt(2 * HOUR, token);
    expect(await readUpdates()).toEqual([HOUR, 2 * HOUR]);
  });

  it('AUTH-27 records the last use once for two requests at the same time', async () => {
    const token = await open();
    // Holds the row, so that both requests read the old time before either one writes.
    const holder = new Client({ connectionString: database.url('florize_migrator') });
    await holder.connect();
    try {
      await holder.query('BEGIN; SELECT 1 FROM sessions FOR UPDATE');
      const both = Promise.all([resolveAt(HOUR, token), resolveAt(HOUR, token)]);
      await waitForLocks(holder, 2);
      await holder.query('COMMIT');

      expect(await both).toEqual([{ user: USER }, { user: USER }]);
    } finally {
      await holder.end();
    }
    expect(await readUpdates()).toEqual([HOUR]);
  });

  it('AUTH-29 AUTH-30 closes only the session of the token', async () => {
    const [phone, computer] = [await open(), await open()];

    await sessions.close(phone);

    expect(await sessions.resolve(phone)).toBeNull();
    expect(await sessions.resolve(computer)).toEqual({ user: USER });
    expect(await database.query('florize_app', 'SELECT 1 FROM sessions')).toHaveLength(1);
    // The session no longer exists, and that is what was asked for.
    await expect(sessions.close(phone)).resolves.toBeUndefined();
  });

  it('AUTH-55 opens independent sessions for the same account at the same time', async () => {
    const [phone, computer] = await Promise.all([open(), open()]);

    expect(phone).not.toBe(computer);
    expect(await sessions.resolve(phone)).toEqual({ user: USER });
    expect(await sessions.resolve(computer)).toEqual({ user: USER });
  });
});

/** Waits until this many statements are blocked by a lock. */
async function waitForLocks(client: Client, count: number): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const { rows } = await client.query('SELECT 1 FROM pg_locks WHERE NOT granted');
    if (rows.length >= count) return;
    await sleep(10);
  }
  throw new Error(`There were never ${count} statements waiting for a lock`);
}
