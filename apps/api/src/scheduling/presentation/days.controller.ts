import { Body, Controller, Delete, Get, Param, Put, UseInterceptors } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../../shared/http/change-log.js';
import { idPipe } from '../../shared/http/id-param.js';
import { AdjustCapacity } from '../application/adjust-capacity.js';
import { BlockWindow } from '../application/block-window.js';
import { ReadDay, type Day } from '../application/read-day.js';
import { adjustCapacitySchema, dayParamsSchema } from './day.schema.js';

/** One date of the schedule. Staff reads it, and only the owner changes it. */
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/schedule/days/:date')
export class DaysController {
  constructor(
    private readonly readDay: ReadDay,
    private readonly adjustCapacity: AdjustCapacity,
    private readonly blockWindow: BlockWindow,
  ) {}

  @Get()
  read(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
  ): Promise<Day> {
    return this.readDay.execute(store!.tenantId, date);
  }

  @Put('windows/:id')
  @Access('owner')
  @LoggedChange('date capacity')
  adjust(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Param('id', idPipe) windowId: string,
    @Body({ schema: adjustCapacitySchema }) { capacity }: { capacity: number },
  ): Promise<Day> {
    return this.adjustCapacity.execute(store!.tenantId, { date, windowId, capacity });
  }

  @Put('windows/:id/block')
  @Access('owner')
  @LoggedChange('time block')
  block(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Param('id', idPipe) windowId: string,
  ): Promise<Day> {
    return this.blockWindow.block(store!.tenantId, { date, windowId });
  }

  @Delete('windows/:id/block')
  @Access('owner')
  @LoggedChange('time release')
  unblock(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Param('id', idPipe) windowId: string,
  ): Promise<Day> {
    return this.blockWindow.unblock(store!.tenantId, { date, windowId });
  }
}
