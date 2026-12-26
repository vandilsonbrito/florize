import { setTimeout as sleep } from 'node:timers/promises';
import { expect } from 'vitest';
import type { TenantTransaction } from '../src/shared/database/database.service.js';
import { StoreApi, type Person } from './store-api.js';
import { createTwoStores, type TwoStores } from './tenant-tables.js';

export interface Window {
  weekday: number;
  startsAt: string;
  endsAt: string;
  capacity: number;
}

export interface Week {
  today: string;
  minLeadHours: number;
  windows: Window[];
}

export const SATURDAY = 6;

/** Saturday from 8h to 12h with 10 places, unless the test says otherwise. */
export const window = (startsAt = '08:00', endsAt = '12:00', changes: Partial<Window> = {}) => ({
  weekday: SATURDAY,
  startsAt,
  endsAt,
  capacity: 10,
  ...changes,
});

/** The whole api with its database, and two stores with their people. */
export class ScheduleApi {
  stores!: TwoStores;
  owner!: Person;
  staff!: Person;
  ownerOfB!: Person;

  private constructor(readonly api: StoreApi) {}

  static async start(): Promise<ScheduleApi> {
    return new ScheduleApi(await StoreApi.start());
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

  readWeek(person: Person | null = this.owner) {
    return this.api.send('GET', '/store/schedule', { cookie: person?.cookie });
  }

  saveWeek(windows: unknown[], changes: object = {}, person: Person | null = this.owner) {
    const body = { minLeadHours: 2, windows, ...changes };
    return this.api.send('PUT', '/store/schedule', { cookie: person?.cookie, body });
  }

  readDay(date: string, person: Person | null = this.owner) {
    return this.api.send('GET', `/store/schedule/days/${date}`, { cookie: person?.cookie });
  }

  adjust(date: string, windowId: string, body: object, person: Person | null = this.owner) {
    const path = `/store/schedule/days/${date}/windows/${windowId}`;
    return this.api.send('PUT', path, { cookie: person?.cookie, body });
  }

  block(date: string, windowId: string, person: Person | null = this.owner) {
    const path = `/store/schedule/days/${date}/windows/${windowId}/block`;
    return this.api.send('PUT', path, { cookie: person?.cookie });
  }

  unblock(date: string, windowId: string, person: Person | null = this.owner) {
    const path = `/store/schedule/days/${date}/windows/${windowId}/block`;
    return this.api.send('DELETE', path, { cookie: person?.cookie });
  }

  /** `expectedReservedUnits` is what the person saw as reserved in the date. */
  close(date: string, body: object = {}, person: Person | null = this.owner) {
    const path = `/store/schedule/closures/${date}`;
    const sent = { expectedReservedUnits: 0, ...body };
    return this.api.send('PUT', path, { cookie: person?.cookie, body: sent });
  }

  reopen(date: string, person: Person | null = this.owner) {
    return this.api.send('DELETE', `/store/schedule/closures/${date}`, { cookie: person?.cookie });
  }

  listClosures(query = '', person: Person | null = this.owner) {
    return this.api.send('GET', `/store/schedule/closures${query}`, { cookie: person?.cookie });
  }

  listBlocks(query = '', person: Person | null = this.owner) {
    return this.api.send('GET', `/store/schedule/blocks${query}`, { cookie: person?.cookie });
  }

  /**
   * Holds a reservation that was made and not yet confirmed, sends the change, checks that it
   * waits, and confirms the reservation.
   */
  async whileReserving<Answer>(
    reserve: (tx: TenantTransaction) => Promise<unknown>,
    change: () => Promise<Answer>,
  ): Promise<{ answer: Answer }> {
    let confirm!: () => void;
    const confirmation = new Promise<void>((resolve) => (confirm = resolve));
    let reserved!: () => void;
    const taken = new Promise<void>((resolve) => (reserved = resolve));
    const reservation = this.api.service.withTenant(this.stores.a, async (tx) => {
      await reserve(tx);
      reserved();
      await confirmation;
    });
    await Promise.race([taken, reservation]);

    let isAnswered = false;
    const answer = change().finally(() => (isAnswered = true));
    await sleep(300);
    const answeredEarly = isAnswered;
    confirm();
    await reservation;
    expect(answeredEarly, 'the change did not wait for the reservation').toBe(false);
    return { answer: await answer };
  }

  /** The times of the week of a store, as the database keeps them, turned off ones included. */
  rows(tenantId = this.stores.a) {
    return this.api.database.queryAsSuperuser<{ id: string; time: string; is_active: boolean }>(
      `SELECT id, weekday || ' ' || to_char(starts_at, 'HH24:MI') || '-' ||
              to_char(ends_at, 'HH24:MI') || ' ' || capacity_units AS time, is_active
       FROM schedule_windows WHERE tenant_id = $1 ORDER BY weekday, starts_at`,
      [tenantId],
    );
  }
}
