import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { idPipe } from '../../shared/http/id-param.js';
import { AdjustCapacity } from '../application/adjust-capacity.js';
import { ReadDay, type Day } from '../application/read-day.js';
import { adjustCapacitySchema, dayParamsSchema } from './day.schema.js';

/** One date of the schedule. Staff reads it, and only the owner changes it. */
@Controller('store/schedule/days/:date')
export class DaysController {
  constructor(
    private readonly readDay: ReadDay,
    private readonly adjustCapacity: AdjustCapacity,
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
  adjust(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Param('id', idPipe) windowId: string,
    @Body({ schema: adjustCapacitySchema }) { capacity }: { capacity: number },
  ): Promise<Day> {
    return this.adjustCapacity.execute(store!.tenantId, { date, windowId, capacity });
  }
}
