import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Access } from '../../shared/http/access.js';
import { ReadOrderTracking, type OrderTracking } from '../application/read-order-tracking.js';
import { ReadPaymentStatus, type PaymentStatus } from '../application/read-payment-status.js';
import { SimulatePayment } from '../application/simulate-payment.js';

// Public: who has the link sees the order, whether the store is on the air or not.
@Access('public')
@Controller('order-links')
export class OrderLinksController {
  constructor(
    private readonly orderTracking: ReadOrderTracking,
    private readonly paymentStatus: ReadPaymentStatus,
    private readonly simulatePayment: SimulatePayment,
  ) {}

  @Get(':token')
  order(@Param('token') token: string): Promise<OrderTracking> {
    return this.orderTracking.execute(token);
  }

  @Get(':token/payment')
  payment(@Param('token') token: string): Promise<PaymentStatus> {
    return this.paymentStatus.execute(token);
  }

  @Post(':token/simulated-payment')
  @HttpCode(200)
  approve(@Param('token') token: string): Promise<PaymentStatus> {
    return this.simulatePayment.execute(token);
  }
}
