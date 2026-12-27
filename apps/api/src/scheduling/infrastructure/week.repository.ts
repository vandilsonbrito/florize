import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import { MAX_WINDOWS, type WeekWindow } from '../domain/week.js';
import { toClock } from './clock.js';

@Injectable()
export class WeekRepository {
  /**
   * The queue of one store, which ends with the transaction. Who changes the schedule goes alone:
   * two saves never mix, and no reservation reads a week that is half saved.
   */
  async lockSchedule({ client, tenantId }: TenantTransaction): Promise<void> {
    await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${tenantId}, 0))`;
  }

  /** Reservations go into the queue together, and behind a change that is waiting. */
  async shareSchedule({ client, tenantId }: TenantTransaction): Promise<void> {
    await client.$executeRaw`SELECT pg_advisory_xact_lock_shared(hashtextextended(${tenantId}, 0))`;
  }

  /** A time that left the week still is one of the store. */
  async hasWindow({ client, tenantId }: TenantTransaction, windowId: string): Promise<boolean> {
    return (await client.scheduleWindow.count({ where: { tenantId, id: windowId } })) === 1;
  }

  /** The times of the week, in the order of their start. */
  async list({ client, tenantId }: TenantTransaction): Promise<WeekWindow[]> {
    const windows = await client.scheduleWindow.findMany({
      where: { tenantId, isActive: true },
      select: { weekday: true, startsAt: true, endsAt: true, capacityUnits: true },
      orderBy: [{ startsAt: 'asc' }, { endsAt: 'asc' }, { weekday: 'asc' }],
      take: MAX_WINDOWS,
    });
    return windows.map((window) => ({
      weekday: window.weekday,
      startsAt: toClock(window.startsAt),
      endsAt: toClock(window.endsAt),
      capacity: window.capacityUnits,
    }));
  }

  /**
   * Turns every time off and then turns on, or creates, the ones received. A time with the same
   * weekday, start and end is the same record, so the records of the dates stay tied to it.
   */
  async replace({ client, tenantId }: TenantTransaction, windows: WeekWindow[]): Promise<void> {
    await client.scheduleWindow.updateMany({
      where: { tenantId, isActive: true },
      data: { isActive: false },
    });
    await client.$executeRaw`
      INSERT INTO schedule_windows (tenant_id, weekday, starts_at, ends_at, capacity_units)
      SELECT ${tenantId}::uuid, weekday, "startsAt", "endsAt", capacity
      FROM jsonb_to_recordset(${JSON.stringify(windows)}::jsonb)
        AS received (weekday smallint, "startsAt" time, "endsAt" time, capacity int)
      ON CONFLICT (tenant_id, weekday, starts_at, ends_at)
      DO UPDATE SET capacity_units = excluded.capacity_units, is_active = true`;
  }
}
