import { Controller, Get, Param, Query } from '@nestjs/common';
import { dayParamsSchema } from '../../scheduling/index.js';
import { Current, type CurrentAccess } from '../../shared/http/access.js';
import { pageSchemaOf, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { ReadDayOrders, type DayOrder } from '../application/read-day-orders.js';

/** The orders as the store works on them, for the owner and for the staff. */
@Controller('store/orders')
export class StoreOrdersController {
  constructor(private readonly readDayOrders: ReadDayOrders) {}

  @Get('days/:date')
  listDay(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Query({ schema: pageSchemaOf(100) }) query: PageQuery,
  ): Promise<Page<DayOrder>> {
    return this.readDayOrders.execute(store!.tenantId, date, query);
  }
}
