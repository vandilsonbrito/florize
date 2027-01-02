import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { dayParamsSchema } from '../../scheduling/index.js';
import { Current, type CurrentAccess } from '../../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../../shared/http/change-log.js';
import { idPipe } from '../../shared/http/id-param.js';
import { pageSchemaOf, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { AdvanceOrder } from '../application/advance-order.js';
import type { OrderDetails } from '../application/order-details.js';
import { ReadDayOrders, type DayOrder } from '../application/read-day-orders.js';
import { ReadOrder } from '../application/read-order.js';
import { advanceOrderSchema, type AdvanceOrderInput } from './advance-order.schema.js';

/** The orders as the store works on them, for the owner and for the staff. */
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/orders')
export class StoreOrdersController {
  private readonly log = new Logger(StoreOrdersController.name);

  constructor(
    private readonly readDayOrders: ReadDayOrders,
    private readonly readOrder: ReadOrder,
    private readonly advanceOrder: AdvanceOrder,
  ) {}

  @Get('days/:date')
  listDay(
    @Current() { store }: CurrentAccess,
    @Param({ schema: dayParamsSchema }) { date }: { date: string },
    @Query({ schema: pageSchemaOf(100) }) query: PageQuery,
  ): Promise<Page<DayOrder>> {
    return this.readDayOrders.execute(store!.tenantId, date, query);
  }

  @Get(':orderId')
  async read(
    @Current() { store, user }: CurrentAccess,
    @Param('orderId', idPipe) orderId: string,
  ): Promise<OrderDetails> {
    const order = await this.readOrder.execute(store!.tenantId, orderId);
    this.log.log({ tenantId: store!.tenantId, userId: user!.id, orderId }, 'order read');
    return order;
  }

  /** Answers with the order as it is after the change. */
  @Post(':orderId/status')
  @HttpCode(200)
  @LoggedChange('order status')
  async advance(
    @Current() { store, user }: CurrentAccess,
    @Param('orderId', idPipe) orderId: string,
    @Body({ schema: advanceOrderSchema }) change: AdvanceOrderInput,
  ): Promise<OrderDetails> {
    const { tenantId } = store!;
    await this.advanceOrder.execute(tenantId, orderId, { ...change, userId: user!.id });
    return this.readOrder.execute(tenantId, orderId);
  }
}
