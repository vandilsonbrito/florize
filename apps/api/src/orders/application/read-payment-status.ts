import { Inject, Injectable } from '@nestjs/common';
import { Payments } from '../../payments/index.js';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService } from '../../shared/database/database.service.js';
import { NotFoundError } from '../../shared/errors/app-errors.js';
import { hashLinkToken } from '../../shared/links/link-token.js';
import { StoresService, type StoreHeading } from '../../tenants/index.js';
import { hideEmail } from '../domain/hide-email.js';
import { OrderRepository } from '../infrastructure/order.repository.js';

export interface PaymentStatus {
  status: string;
  /** The number of the order. */
  code: string;
  isSimulated: boolean;
  totalCents: number;
  /** Partly hidden: who got the link forwarded would read it. */
  buyerEmail: string;
  /** `null` if no page of payment was made. */
  paymentEndsAt: Date | null;
  reservationEndsAt: Date;
  /** So that the time left does not depend on the clock of who reads it. */
  serverNow: Date;
  store: StoreHeading;
}

/** Shows how the payment of an order goes to who has its link. */
@Injectable()
export class ReadPaymentStatus {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly payments: Payments,
    private readonly stores: StoresService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async execute(token: string): Promise<PaymentStatus> {
    const link = await this.database.inTransaction((tx) =>
      this.orders.findLink(tx, hashLinkToken(token)),
    );
    if (!link) throw new NotFoundError();
    const { order, page } = await this.database.withTenant(link.tenantId, async (tx) => ({
      order: await this.orders.readPaymentFields(tx, link.orderId),
      page: await this.payments.findPage(tx, link.orderId),
    }));
    return {
      ...order,
      buyerEmail: hideEmail(order.buyerEmail),
      isSimulated: this.env.PAYMENT_PROVIDER === 'simulated',
      paymentEndsAt: page?.checkoutExpiresAt ?? null,
      serverNow: new Date(),
      store: await this.stores.findHeading(link.tenantId),
    };
  }
}
