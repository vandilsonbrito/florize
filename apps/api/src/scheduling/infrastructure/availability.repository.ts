import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import type { AvailableDate, AvailableWindow } from '../domain/availability.js';

export interface AvailabilityPeriod {
  /** As "2027-05-06", in the calendar of the store. */
  from: string;
  to: string;
  now: Date;
  timezone: string;
  minLeadHours: number;
}

/** A time of a date, or a date alone when it has no time to show. */
type Row = { date: string } & (AvailableWindow | { id: null });

/** What many dates offer. One date follows the same rule as in the panel, `listDay`. */
@Injectable()
export class AvailabilityRepository {
  async listDates(tx: TenantTransaction, period: AvailabilityPeriod): Promise<AvailableDate[]> {
    return groupByDate(await this.listRows(tx, period));
  }

  /**
   * One command, so that records, week and closed dates are of the same moment. The notice is
   * compared as `takePlaces` does, so that the query and the reservation never disagree.
   */
  private listRows(
    { client, tenantId }: TenantTransaction,
    { from, to, now, timezone, minLeadHours }: AvailabilityPeriod,
  ): Promise<Row[]> {
    return client.$queryRaw<Row[]>`
      WITH days AS (
        SELECT ${from}::date + passed AS day
        FROM generate_series(0, ${to}::date - ${from}::date) AS passed
      ),
      times AS (
        SELECT s.slot_date AS day, s.window_id AS id, s.starts_at, s.ends_at,
               s.capacity_units - s.reserved_units AS vacancies, s.is_blocked
        FROM capacity_slots s
        WHERE s.tenant_id = ${tenantId}::uuid
          AND s.slot_date BETWEEN ${from}::date AND ${to}::date
        UNION ALL
        SELECT d.day, w.id, w.starts_at, w.ends_at, w.capacity_units, false
        FROM days d
        JOIN schedule_windows w ON w.weekday = EXTRACT(DOW FROM d.day)
        WHERE w.tenant_id = ${tenantId}::uuid
          AND w.is_active
          AND NOT EXISTS (
            SELECT 1 FROM capacity_slots kept
            WHERE kept.tenant_id = w.tenant_id
              AND kept.slot_date = d.day
              AND kept.starts_at < w.ends_at
              AND w.starts_at < kept.ends_at)
      )
      SELECT d.day::text AS date, t.id, to_char(t.starts_at, 'HH24:MI') AS "startsAt",
             to_char(t.ends_at, 'HH24:MI') AS "endsAt", t.vacancies,
             NOT ((d.day + t.starts_at) AT TIME ZONE ${timezone}::text
                  >= ${now}::timestamptz + make_interval(hours => ${minLeadHours}::int))
               AS "isPastLeadTime"
      FROM days d
      LEFT JOIN times t ON t.day = d.day
        AND NOT t.is_blocked
        AND NOT EXISTS (
          SELECT 1 FROM schedule_closures c
          WHERE c.tenant_id = ${tenantId}::uuid AND c.closed_date = d.day)
      ORDER BY d.day, t.starts_at`;
  }
}

/** The rows come in the order of the dates and, in a date, of the start of its times. */
function groupByDate(rows: Row[]): AvailableDate[] {
  const dates: AvailableDate[] = [];
  for (const { date, ...time } of rows) {
    if (dates.at(-1)?.date !== date) dates.push({ date, isClosed: true, windows: [] });
    if (time.id === null) continue;
    const day = dates.at(-1)!;
    day.isClosed = false;
    day.windows.push(time);
  }
  return dates;
}
