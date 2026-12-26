import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import { StoreScheduleService } from '../../tenants/index.js';
import type { AvailableDate } from '../domain/availability.js';
import { addDays, getToday } from '../domain/store-date.js';
import { AvailabilityRepository } from '../infrastructure/availability.repository.js';

@Injectable()
export class ReadAvailability {
  constructor(
    private readonly stores: StoreScheduleService,
    private readonly availability: AvailabilityRepository,
  ) {}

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
