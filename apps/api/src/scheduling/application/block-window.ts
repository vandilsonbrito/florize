import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { NotFoundError } from '../../shared/errors/app-errors.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { SlotRepository, type SlotKey } from '../infrastructure/slot.repository.js';
import { WeekRepository } from '../infrastructure/week.repository.js';
import { assertNotPast } from './assert-not-past.js';
import { ReadDay, type Day } from './read-day.js';

/** Stops and starts again the sales of one time in one date. */
@Injectable()
export class BlockWindow {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly slots: SlotRepository,
    private readonly readDay: ReadDay,
  ) {}

  /** What is already reserved stays. */
  block(tenantId: string, key: SlotKey): Promise<Day> {
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      await assertNotPast(this.stores, tx, key.date);
      await this.slots.createFromWeek(tx, key);
      await this.slots.setBlocked(tx, key, true);
      return this.readOffered(tx, key);
    });
  }

  /** The record of the date stays, with the places that it had. */
  unblock(tenantId: string, key: SlotKey): Promise<Day> {
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      await assertNotPast(this.stores, tx, key.date);
      await this.slots.setBlocked(tx, key, false);
      return this.readOffered(tx, key);
    });
  }

  private async readOffered(tx: TenantTransaction, { date, windowId }: SlotKey): Promise<Day> {
    const day = await this.readDay.read(tx, date);
    if (!day.windows.some((window) => window.id === windowId)) throw new NotFoundError();
    return day;
  }
}
