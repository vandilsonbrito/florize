import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService } from '../../shared/database/database.service.js';
import { NotFoundError } from '../../shared/errors/app-errors.js';
import { hashLinkToken } from '../../shared/links/link-token.js';
import { OrderRepository } from '../infrastructure/order.repository.js';
import { ConfirmOrder } from './confirm-order.js';
import { ReadPaymentStatus, type PaymentStatus } from './read-payment-status.js';

/** Stands for the notice of payment of the provider, while no money moves. */
@Injectable()
export class SimulatePayment {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly confirmOrder: ConfirmOrder,
    private readonly paymentStatus: ReadPaymentStatus,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async execute(token: string): Promise<PaymentStatus> {
    // Before any reading: with real money, this route must not exist.
    if (this.env.PAYMENT_PROVIDER !== 'simulated') throw new NotFoundError();
    const link = await this.database.inTransaction((tx) =>
      this.orders.findLink(tx, hashLinkToken(token)),
    );
    if (!link) throw new NotFoundError();
    await this.confirmOrder.execute(link.tenantId, link.orderId);
    return this.paymentStatus.execute(token);
  }
}
