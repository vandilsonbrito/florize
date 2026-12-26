import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../shared/database/database.service.js';
import { StoreRepository, type StoreSchedule } from './store.repository.js';

/** What the schedule reads and changes in the store. It works in the transaction of the caller. */
@Injectable()
export class StoreScheduleService {
  constructor(private readonly stores: StoreRepository) {}

  read(tx: TenantTransaction): Promise<StoreSchedule> {
    return this.stores.findSchedule(tx);
  }

  setMinLeadHours(tx: TenantTransaction, minLeadHours: number): Promise<void> {
    return this.stores.updateMinLeadHours(tx, minLeadHours);
  }
}
