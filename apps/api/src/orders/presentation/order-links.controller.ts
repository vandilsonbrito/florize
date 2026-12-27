import { Controller, Get, Param } from '@nestjs/common';
import { Access } from '../../shared/http/access.js';
import { ReadPaymentStatus, type PaymentStatus } from '../application/read-payment-status.js';

// Public: who has the link sees the order, whether the store is on the air or not.
@Access('public')
@Controller('order-links')
export class OrderLinksController {
  constructor(private readonly paymentStatus: ReadPaymentStatus) {}

  @Get(':token/payment')
  payment(@Param('token') token: string): Promise<PaymentStatus> {
    return this.paymentStatus.execute(token);
  }
}
