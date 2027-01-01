import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import type { WeekChanges } from '../domain/week.js';
import { toClock } from './clock.js';

/** What a reservation asks for, and the rules of the store that it must respect. */
export interface ReservationRequest {
  windowId: string;
  /** As "2027-05-06", in the calendar of the store. */
  date: string;
  units: number;
  now: Date;
  timezone: string;
  minLeadHours: number;
  maxAdvanceDays: number;
}

export interface SlotKey {
  windowId: string;
  /** As "2027-05-06", in the calendar of the store. */
  date: string;
}

/** A time of a date that does not sell. */
export interface Block extends SlotKey {
  startsAt: string;
  endsAt: string;
  reserved: number;
}

/** A time as a date offers it. `id` is the one of the time of the week. */
export interface DayWindow {
  id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  reserved: number;
  isBlocked: boolean;
  /** False when the date keeps a record of its own. */
  followsWeek: boolean;
}

/** The record that keeps the places of a time in a date. */
export interface ReservedTime {
  id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  reserved: number;
}

/** When a record of a time is, as "2027-05-06" and "08:00". */
export interface SlotTime {
  date: string;
  startsAt: string;
  endsAt: string;
}

/** What makes the record `s` sell, apart from how many places it has left. */
const sells = ({ date, now, timezone, minLeadHours, maxAdvanceDays }: ReservationRequest) =>
  Prisma.sql`
    NOT s.is_blocked
    AND (s.slot_date + s.starts_at) AT TIME ZONE ${timezone}::text
        >= ${now}::timestamptz + make_interval(hours => ${minLeadHours}::int)
    AND s.slot_date
        <= (${now}::timestamptz AT TIME ZONE ${timezone}::text)::date + ${maxAdvanceDays}::int
    AND NOT EXISTS (
      SELECT 1 FROM schedule_closures c
      WHERE c.tenant_id = s.tenant_id AND c.closed_date = ${date}::date)`;

/** The records of a time in a date. */
@Injectable()
export class SlotRepository {
  /**
   * Gives the time a record of its own in the date, with what the week says now. It does nothing
   * when the record exists, when the week does not offer the time in that date, or when the record
   * of another time crosses it: `ON CONFLICT` covers the exclusion constraint too.
   */
  async createFromWeek(
    { client, tenantId }: TenantTransaction,
    { windowId, date }: SlotKey,
  ): Promise<void> {
    await client.$executeRaw`
      INSERT INTO capacity_slots
        (tenant_id, window_id, slot_date, starts_at, ends_at, capacity_units)
      SELECT tenant_id, id, ${date}::date, starts_at, ends_at, capacity_units
      FROM schedule_windows
      WHERE tenant_id = ${tenantId}::uuid
        AND id = ${windowId}::uuid
        AND is_active
        AND weekday = EXTRACT(DOW FROM ${date}::date)
      ON CONFLICT DO NOTHING`;
  }

  /**
   * Checks and takes the places in one command, so that two reservations never take the same ones:
   * the second waits for the first and checks again. Gives the id of the record, or nothing.
   */
  async takePlaces(
    { client, tenantId }: TenantTransaction,
    request: ReservationRequest,
  ): Promise<string | undefined> {
    const { windowId, date, units } = request;
    const [record] = await client.$queryRaw<{ id: string }[]>`
      UPDATE capacity_slots s
      SET reserved_units = s.reserved_units + ${units}::int
      WHERE s.tenant_id = ${tenantId}::uuid
        AND s.window_id = ${windowId}::uuid
        AND s.slot_date = ${date}::date
        AND s.reserved_units + ${units}::int <= s.capacity_units
        AND ${sells(request)}
      RETURNING s.id`;
    return record?.id;
  }

  /** Tells if the time sells in the date, however many places it has left. */
  async isOnSale(
    { client, tenantId }: TenantTransaction,
    request: ReservationRequest,
  ): Promise<boolean> {
    const records = await client.$queryRaw<unknown[]>`
      SELECT 1 FROM capacity_slots s
      WHERE s.tenant_id = ${tenantId}::uuid
        AND s.window_id = ${request.windowId}::uuid
        AND s.slot_date = ${request.date}::date
        AND ${sells(request)}`;
    return records.length === 1;
  }

  /** Tells if the places were given back. It is one command for the same reason as above. */
  async givePlaces(
    { client, tenantId }: TenantTransaction,
    slotId: string,
    units: number,
  ): Promise<boolean> {
    const changed = await client.$executeRaw`
      UPDATE capacity_slots
      SET reserved_units = reserved_units - ${units}::int
      WHERE tenant_id = ${tenantId}::uuid
        AND id = ${slotId}::uuid
        AND reserved_units >= ${units}::int`;
    return changed === 1;
  }

  /**
   * The dates, from `from` on, whose records keep a change of the week out: the record of a time
   * that was removed or changed, or one that crosses a time that is new or changed.
   */
  async listKeptDates(
    { client, tenantId }: TenantTransaction,
    { from, removed, changed }: WeekChanges & { from: string },
  ): Promise<string[]> {
    const rows = await client.$queryRaw<{ date: string }[]>`
      SELECT DISTINCT kept.slot_date::text AS date
      FROM capacity_slots kept
      WHERE kept.tenant_id = ${tenantId}::uuid
        AND kept.slot_date >= ${from}::date
        AND (
          EXISTS (
            SELECT 1 FROM jsonb_to_recordset(${JSON.stringify(removed)}::jsonb)
              AS gone (weekday int, "startsAt" time, "endsAt" time)
            WHERE gone.weekday = EXTRACT(DOW FROM kept.slot_date)
              AND gone."startsAt" = kept.starts_at
              AND gone."endsAt" = kept.ends_at)
          OR EXISTS (
            SELECT 1 FROM jsonb_to_recordset(${JSON.stringify(changed)}::jsonb)
              AS other (weekday int, "startsAt" time, "endsAt" time)
            WHERE other.weekday = EXTRACT(DOW FROM kept.slot_date)
              AND other."startsAt" < kept.ends_at
              AND kept.starts_at < other."endsAt"))
      ORDER BY date`;
    return rows.map(({ date }) => date);
  }

  /**
   * The times of a date, in the order of their start: its records, and the times of the week that
   * no record crosses. It is one command, so that both halves see the same moment.
   */
  listDay({ client, tenantId }: TenantTransaction, date: string): Promise<DayWindow[]> {
    return client.$queryRaw<DayWindow[]>`
      SELECT window_id AS id, to_char(starts_at, 'HH24:MI') AS "startsAt",
             to_char(ends_at, 'HH24:MI') AS "endsAt", capacity_units AS capacity,
             reserved_units AS reserved, is_blocked AS "isBlocked", false AS "followsWeek"
      FROM capacity_slots
      WHERE tenant_id = ${tenantId}::uuid AND slot_date = ${date}::date
      UNION ALL
      SELECT w.id, to_char(w.starts_at, 'HH24:MI'), to_char(w.ends_at, 'HH24:MI'),
             w.capacity_units, 0, false, true
      FROM schedule_windows w
      WHERE w.tenant_id = ${tenantId}::uuid
        AND w.is_active
        AND w.weekday = EXTRACT(DOW FROM ${date}::date)
        AND NOT EXISTS (
          SELECT 1 FROM capacity_slots kept
          WHERE kept.tenant_id = w.tenant_id
            AND kept.slot_date = ${date}::date
            AND kept.starts_at < w.ends_at
            AND w.starts_at < kept.ends_at)
      ORDER BY "startsAt"`;
  }

  /** No limit: the records of a date never cross, so they are few. */
  async listRecords(
    { client, tenantId }: TenantTransaction,
    date: string,
  ): Promise<ReservedTime[]> {
    const records = await client.capacitySlot.findMany({
      where: { tenantId, slotDate: new Date(date) },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        capacityUnits: true,
        reservedUnits: true,
      },
    });
    return records.map((record) => ({
      id: record.id,
      startsAt: toClock(record.startsAt),
      endsAt: toClock(record.endsAt),
      capacity: record.capacityUnits,
      reserved: record.reservedUnits,
    }));
  }

  async findTime({ client, tenantId }: TenantTransaction, id: string): Promise<SlotTime> {
    const record = await client.capacitySlot.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id } },
      select: { slotDate: true, startsAt: true, endsAt: true },
    });
    return {
      date: record.slotDate.toISOString().slice(0, 10),
      startsAt: toClock(record.startsAt),
      endsAt: toClock(record.endsAt),
    };
  }

  /** Tells if the record took the new places. It does not when they are below what is reserved. */
  async setCapacity(
    { client, tenantId }: TenantTransaction,
    { windowId, date, capacity }: SlotKey & { capacity: number },
  ): Promise<boolean> {
    const changed = await client.$executeRaw`
      UPDATE capacity_slots
      SET capacity_units = ${capacity}::int
      WHERE tenant_id = ${tenantId}::uuid
        AND window_id = ${windowId}::uuid
        AND slot_date = ${date}::date
        AND reserved_units <= ${capacity}::int`;
    return changed === 1;
  }

  /** It does nothing when the time has no record in the date. */
  async setBlocked(
    { client, tenantId }: TenantTransaction,
    { windowId, date }: SlotKey,
    isBlocked: boolean,
  ): Promise<void> {
    await client.capacitySlot.updateMany({
      where: { tenantId, windowId, slotDate: new Date(date) },
      data: { isBlocked },
    });
  }

  /** By date and start, which no two records share: they cannot cross in a date. */
  async listBlocked(
    { client, tenantId }: TenantTransaction,
    from: string,
    page: { skip: number; take: number },
  ): Promise<Block[]> {
    const records = await client.capacitySlot.findMany({
      where: { tenantId, isBlocked: true, slotDate: { gte: new Date(from) } },
      select: { windowId: true, slotDate: true, startsAt: true, endsAt: true, reservedUnits: true },
      orderBy: [{ slotDate: 'asc' }, { startsAt: 'asc' }],
      ...page,
    });
    return records.map((record) => ({
      date: record.slotDate.toISOString().slice(0, 10),
      windowId: record.windowId,
      startsAt: toClock(record.startsAt),
      endsAt: toClock(record.endsAt),
      reserved: record.reservedUnits,
    }));
  }

  countBlocked({ client, tenantId }: TenantTransaction, from: string): Promise<number> {
    return client.capacitySlot.count({
      where: { tenantId, isBlocked: true, slotDate: { gte: new Date(from) } },
    });
  }

  /** What all the times of a date keep reserved together. */
  async sumReserved({ client, tenantId }: TenantTransaction, date: string): Promise<number> {
    const { _sum } = await client.capacitySlot.aggregate({
      where: { tenantId, slotDate: new Date(date) },
      _sum: { reservedUnits: true },
    });
    return _sum.reservedUnits ?? 0;
  }

  /** What the record of a time in a date keeps reserved, or nothing when there is no record. */
  async findReserved(
    { client, tenantId }: TenantTransaction,
    { windowId, date }: SlotKey,
  ): Promise<number | undefined> {
    const record = await client.capacitySlot.findUnique({
      where: { tenantId_windowId_slotDate: { tenantId, windowId, slotDate: new Date(date) } },
      select: { reservedUnits: true },
    });
    return record?.reservedUnits;
  }
}
