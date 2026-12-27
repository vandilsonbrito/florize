import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { StoreScheduleService } from '../../tenants/index.js';
import {
  findFirst,
  getWeek,
  type AvailableDate,
  type FirstAvailable,
  type WeekOfDates,
} from '../domain/availability.js';
import { addDays, getToday } from '../domain/store-date.js';
import { AvailabilityRepository } from '../infrastructure/availability.repository.js';

export interface Availability extends WeekOfDates {
  today: string;
  /** Looked for in every date the store sells, not only in the days shown. */
  firstAvailable: FirstAvailable | null;
}

@Injectable()
export class ReadAvailability {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly availability: AvailabilityRepository,
  ) {}

  /** Without a date, shows the group of the first time that fits or, with none, of today. */
  async execute(
    tenantId: string,
    { quantity, date, after }: { quantity: number; date?: string; after?: string },
  ): Promise<Availability> {
    const { today, dates } = await this.database.withTenant(tenantId, (tx) => this.listAll(tx));
    const firstAvailable = findFirst(dates, quantity, after);
    const week = getWeek(dates, date ?? firstAvailable?.date ?? today);
    return { today, ...week, firstAvailable };
  }

  /** Every date from today where the store is to the last one it sells. */
  async listAll(tx: TenantTransaction): Promise<{ today: string; dates: AvailableDate[] }> {
    const { timezone, minLeadHours, maxAdvanceDays } = await this.stores.read(tx);
    const now = new Date();
    const today = getToday(timezone, now);
    const to = addDays(today, maxAdvanceDays);
    const period = { from: today, to, now, timezone, minLeadHours };
    return { today, dates: await this.availability.listDates(tx, period) };
  }
}
