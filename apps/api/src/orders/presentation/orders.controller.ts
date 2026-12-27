import { Body, Controller, Headers, Ip, Param, Post } from '@nestjs/common';
import { Access } from '../../shared/http/access.js';
import { createValidationPipe } from '../../shared/http/validation.js';
import type { CreateOrderInput } from '../application/create-order-input.js';
import type { PlacedOrder } from '../application/create-order.js';
import { OrderAttempts } from '../application/order-attempts.js';
import { PlaceOrder } from '../application/place-order.js';
import { createOrderSchema, readIdempotencyKey } from './create-order.schema.js';

// Not `storefront`: a purchase already made is answered after the store leaves the air.
@Access('public')
@Controller('stores/:slug/orders')
export class OrdersController {
  private readonly validation = createValidationPipe();

  constructor(
    private readonly placeOrder: PlaceOrder,
    private readonly attempts: OrderAttempts,
  ) {}

  /**
   * The body is validated here, and not by `@Body({ schema })`, so that a purchase refused for
   * what it has also counts in the limit of its address.
   */
  @Post()
  async create(
    @Param('slug') slug: string,
    @Ip() ip: string,
    @Headers('idempotency-key') header: string | undefined,
    @Body() body: unknown,
  ): Promise<PlacedOrder> {
    const sent = await this.attempts.countRefusal(ip, async () => ({
      key: readIdempotencyKey(header),
      request: await this.readBody(body),
    }));
    return this.placeOrder.execute({ slug, ip, ...sent });
  }

  private readBody(body: unknown): Promise<CreateOrderInput> {
    const metadata = { type: 'body', schema: createOrderSchema } as const;
    return this.validation.transform(body, metadata) as Promise<CreateOrderInput>;
  }
}
