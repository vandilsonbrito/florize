import { Controller, Get, Logger, Param, Query } from '@nestjs/common';
import { dayParamsSchema } from '../../scheduling/index.js';
import { Current, type CurrentAccess } from '../../shared/http/access.js';
import { idPipe } from '../../shared/http/id-param.js';
import { pageSchemaOf, type Page, type PageQuery } from '../../shared/http/pagination.js';
import type { OrderDetails } from '../application/order-details.js';
import { ReadDayOrders, type DayOrder } from '../application/read-day-orders.js';
import { ReadOrder } from '../application/read-order.js';

/** The orders as the store works on them, for the owner and for the staff. */
@Controller('store/orders')
export class StoreOrdersController {
  private readonly log = new Logger(StoreOrdersController.name);

  constructor(
    private readonly readDayOrders: ReadDayOrders,
    private readonly readOrder: ReadOrder,
  ) {}

  @Get('days/:date')
  listDay(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Query({ schema: pageSchemaOf(100) }) query: PageQuery,
  ): Promise<Page<DayOrder>> {
    return this.readDayOrders.execute(store!.tenantId, date, query);
  }

  @Get(':id')
  async read(
    @Current() { store, user }: CurrentAccess,
    @Param('id', idPipe) orderId: string,
  ): Promise<OrderDetails> {
    const order = await this.readOrder.execute(store!.tenantId, orderId);
    this.log.log({ tenantId: store!.tenantId, userId: user!.id, orderId }, 'order read');
    return order;
  }
}
