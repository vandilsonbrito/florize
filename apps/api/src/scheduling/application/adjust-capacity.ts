import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/app-errors.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { isPastDate } from '../domain/store-date.js';
import { SlotRepository, type SlotKey } from '../infrastructure/slot.repository.js';
import { WeekRepository } from '../infrastructure/week.repository.js';
import { ReadDay, type Day } from './read-day.js';

export type Adjustment = SlotKey & { capacity: number };

@Injectable()
export class AdjustCapacity {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly slots: SlotRepository,
    private readonly readDay: ReadDay,
  ) {}

  /** Changes the places of a time in one date only, never below what is reserved. */
  execute(tenantId: string, adjustment: Adjustment): Promise<Day> {
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      await this.assertNotPast(tx, adjustment.date);
      await this.slots.createFromWeek(tx, adjustment);
      if (!(await this.slots.setCapacity(tx, adjustment))) await this.refuse(tx, adjustment);
      return this.readDay.read(tx, adjustment.date);
    });
  }

  private async assertNotPast(tx: TenantTransaction, date: string): Promise<void> {
    const { timezone } = await this.stores.read(tx);
    if (isPastDate(date, timezone, new Date())) {
      throw new ValidationError([{ path: 'date', code: 'PAST_DATE' }]);
    }
  }

  private async refuse(tx: TenantTransaction, key: SlotKey): Promise<never> {
    const reservedUnits = await this.slots.findReserved(tx, key);
    if (reservedUnits === undefined) throw new NotFoundError();
    throw new ConflictError('CAPACITY_BELOW_RESERVED', { details: { reservedUnits } });
  }
}
