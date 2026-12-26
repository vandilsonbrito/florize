import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service.js';
import { toSkipTake, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { StoreScheduleService } from '../../tenants/index.js';
import { getToday } from '../domain/store-date.js';
import { SlotRepository, type Block } from '../infrastructure/slot.repository.js';

@Injectable()
export class ListBlocks {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreScheduleService,
    private readonly slots: SlotRepository,
  ) {}

  /** The blocks from today on. */
  execute(tenantId: string, query: PageQuery): Promise<Page<Block>> {
    return this.database.withTenant(tenantId, async (tx) => {
      const { timezone } = await this.stores.read(tx);
      const from = getToday(timezone, new Date());
      const items = await this.slots.listBlocked(tx, from, toSkipTake(query));
      const totalItems = await this.slots.countBlocked(tx, from);
      return { items, ...query, totalItems };
    });
  }
}
