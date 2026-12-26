import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service.js';
import { ConflictError } from '../../shared/errors/app-errors.js';
import { toSkipTake, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { getToday } from '../domain/store-date.js';
import { ClosureRepository, type ClosedDate } from '../infrastructure/closure.repository.js';
import { SlotRepository } from '../infrastructure/slot.repository.js';
import { WeekRepository } from '../infrastructure/week.repository.js';
import { assertNotPast } from './assert-not-past.js';

export interface NewClosure extends ClosedDate {
  /** The total of the date that the person saw before confirming. */
  expectedReservedUnits: number;
}

/** The dates on which the store does not sell. */
@Injectable()
export class Closures {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly weeks: WeekRepository,
    private readonly slots: SlotRepository,
    private readonly closures: ClosureRepository,
  ) {}

  /** A date that is already closed stays as it was, with its first reason. */
  close(tenantId: string, { expectedReservedUnits, ...closure }: NewClosure): Promise<void> {
    return this.database.withTenant(tenantId, async (tx) => {
      // Alone in the queue: no reservation changes the total between the reading and the closing.
      await this.weeks.lockSchedule(tx);
      await assertNotPast(this.stores, tx, closure.date);
      if (await this.closures.find(tx, closure.date)) return;

      const reservedUnits = await this.slots.sumReserved(tx, closure.date);
      if (reservedUnits !== expectedReservedUnits) {
        throw new ConflictError('RESERVED_CHANGED', { details: { reservedUnits } });
      }
      await this.closures.add(tx, closure);
    });
  }

  reopen(tenantId: string, date: string): Promise<void> {
    return this.database.withTenant(tenantId, async (tx) => {
      await this.weeks.lockSchedule(tx);
      await assertNotPast(this.stores, tx, date);
      await this.closures.remove(tx, date);
    });
  }

  /** The closed dates from today on. */
  list(tenantId: string, query: PageQuery): Promise<Page<ClosedDate>> {
    return this.database.withTenant(tenantId, async (tx) => {
      const { timezone } = await this.stores.read(tx);
      const from = getToday(timezone, new Date());
      const items = await this.closures.list(tx, from, toSkipTake(query));
      const totalItems = await this.closures.count(tx, from);
      return { items, ...query, totalItems };
    });
  }
}
