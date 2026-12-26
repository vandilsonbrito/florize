import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { getToday } from '../domain/store-date.js';
import type { WeekWindow } from '../domain/week.js';
import { WeekRepository } from '../infrastructure/week.repository.js';

export interface Week {
  today: string;
  minLeadHours: number;
  windows: WeekWindow[];
}

@Injectable()
export class ReadWeek {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
  ) {}

  execute(tenantId: string): Promise<Week> {
    return this.database.withTenant(tenantId, (tx) => this.read(tx));
  }

  async read(tx: TenantTransaction): Promise<Week> {
    const store = await this.stores.read(tx);
    return {
      today: getToday(store.timezone, new Date()),
      minLeadHours: store.minLeadHours,
      windows: await this.weeks.list(tx),
    };
  }
}
