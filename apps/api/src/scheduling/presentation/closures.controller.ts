import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../../shared/http/change-log.js';
import { pageSchema, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { Closures, type NewClosure } from '../application/closures.js';
import type { ClosedDate } from '../infrastructure/closure.repository.js';
import { closeDateSchema } from './closure.schema.js';
import { dayParamsSchema } from './day.schema.js';

/** The closed dates of the schedule. Staff reads them, and only the owner changes them. */
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/schedule/closures')
export class ClosuresController {
  constructor(private readonly closures: Closures) {}

  @Get()
  list(
    @Current() { store }: CurrentAccess,
    @Query({ schema: pageSchema }) query: PageQuery,
  ): Promise<Page<ClosedDate>> {
    return this.closures.list(store!.tenantId, query);
  }

  @Put(':date')
  @Access('owner')
  @LoggedChange('date closing')
  @HttpCode(HttpStatus.NO_CONTENT)
  close(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Body({ schema: closeDateSchema }) body: Omit<NewClosure, 'date'>,
  ): Promise<void> {
    return this.closures.close(store!.tenantId, { date, ...body });
  }

  @Delete(':date')
  @Access('owner')
  @LoggedChange('date reopening')
  @HttpCode(HttpStatus.NO_CONTENT)
  reopen(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
  ): Promise<void> {
    return this.closures.reopen(store!.tenantId, date);
  }
}
