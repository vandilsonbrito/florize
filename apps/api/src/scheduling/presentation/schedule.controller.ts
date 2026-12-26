import { Body, Controller, Get, Put, Query, UseInterceptors } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../../shared/http/change-log.js';
import { pageSchema, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { ListBlocks } from '../application/list-blocks.js';
import { ReadWeek, type Week } from '../application/read-week.js';
import { SaveWeek, type NewWeek, type SavedWeek } from '../application/save-week.js';
import type { Block } from '../infrastructure/slot.repository.js';
import { saveWeekSchema } from './save-week.schema.js';

/** The schedule of the store of who is signed in. Staff reads it, and only the owner changes it. */
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/schedule')
export class ScheduleController {
  constructor(
    private readonly readWeek: ReadWeek,
    private readonly saveWeek: SaveWeek,
    private readonly listBlocks: ListBlocks,
  ) {}

  @Get()
  read(@Current() { store }: CurrentAccess): Promise<Week> {
    return this.readWeek.execute(store!.tenantId);
  }

  @Get('blocks')
  blocks(
    @Current() { store }: CurrentAccess,
    @Query({ schema: pageSchema }) query: PageQuery,
  ): Promise<Page<Block>> {
    return this.listBlocks.execute(store!.tenantId, query);
  }

  @Put()
  @Access('owner')
  @LoggedChange('schedule week')
  save(
    @Current() { store }: CurrentAccess,
    @Body({ schema: saveWeekSchema }) input: NewWeek,
  ): Promise<SavedWeek> {
    return this.saveWeek.execute(store!.tenantId, input);
  }
}
