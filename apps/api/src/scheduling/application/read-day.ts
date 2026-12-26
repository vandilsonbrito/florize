import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { isPastDate } from '../domain/store-date.js';
import { ClosureRepository, type Closure } from '../infrastructure/closure.repository.js';
import { SlotRepository, type DayWindow } from '../infrastructure/slot.repository.js';

export interface Day {
  date: string;
  isPast: boolean;
  closure: Closure | null;
  windows: DayWindow[];
}

@Injectable()
export class ReadDay {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly slots: SlotRepository,
    private readonly closures: ClosureRepository,
  ) {}

  execute(tenantId: string, date: string): Promise<Day> {
    return this.database.withTenant(tenantId, (tx) => this.read(tx, date));
  }

  async read(tx: TenantTransaction, date: string): Promise<Day> {
    const store = await this.stores.read(tx);
    return {
      date,
      isPast: isPastDate(date, store.timezone, new Date()),
      closure: await this.closures.find(tx, date),
      windows: await this.slots.listDay(tx, date),
    };
  }
}
