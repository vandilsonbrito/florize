import { Body, Controller, Headers, Param, Post } from '@nestjs/common';
import { Access } from '../../shared/http/access.js';
import type { PlacedOrder } from '../application/create-order.js';
import { PlaceOrder } from '../application/place-order.js';
import {
  createOrderSchema,
  readIdempotencyKey,
  type CreateOrderInput,
} from './create-order.schema.js';

// Not `storefront`: a purchase already made is answered after the store leaves the air.
@Access('public')
@Controller('stores/:slug/orders')
export class OrdersController {
  constructor(private readonly placeOrder: PlaceOrder) {}

  @Post()
  create(
    @Param('slug') slug: string,
    @Headers('idempotency-key') key: string | undefined,
    @Body({ schema: createOrderSchema }) request: CreateOrderInput,
  ): Promise<PlacedOrder> {
    return this.placeOrder.execute({ slug, key: readIdempotencyKey(key), request });
  }
}
