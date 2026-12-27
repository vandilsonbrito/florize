import { Inject, Injectable } from '@nestjs/common';
import { Payments, type Checkout } from '../../payments/index.js';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError } from '../../shared/errors/app-errors.js';
import { createLinkToken } from '../../shared/links/link-token.js';
import { paymentMinutes } from '../domain/payment-minutes.js';
import { OrderRepository } from '../infrastructure/order.repository.js';
import type { PlacedOrder } from './create-order.js';
import { ExpireOrder } from './expire-order.js';

export interface OrderToPay extends PlacedOrder {
  tenantId: string;
  /** The address of the store. */
  slug: string;
}

/** Gives the page where an order is paid, and makes it if there is none. */
@Injectable()
export class OpenPayment {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly payments: Payments,
    private readonly expireOrder: ExpireOrder,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** No transaction stays open while the provider answers. */
  async execute(order: OrderToPay): Promise<string> {
    const page = await this.findPage(order);
    if (page) return page.checkoutUrl;
    const now = new Date();
    const minutes = paymentMinutes(order.reservationEndsAt, now);
    if (minutes === null) return this.giveUp(order);
    const checkout = await this.payments.open({
      amountCents: order.totalCents,
      code: order.code,
      minutes,
      returnUrl: this.returnUrl(order),
    });
    return this.keep(order, checkout, new Date(now.getTime() + minutes * 60_000));
  }

  private findPage({ tenantId, id }: OrderToPay) {
    return this.database.withTenant(tenantId, (tx) => this.payments.findPage(tx, id));
  }

  /** Too late to make a page: the order expires now, unless another request has just saved one. */
  private async giveUp(order: OrderToPay): Promise<string> {
    if (await this.expireOrder.expireWithoutPage(order.tenantId, order.id)) {
      throw new ConflictError('ORDER_EXPIRED');
    }
    return (await this.findPage(order))!.checkoutUrl;
  }

  private returnUrl({ slug, id }: OrderToPay): string {
    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'order', id);
    return `${this.env.WEB_ORIGIN[0]}/loja/${slug}/pagamento/${token}`;
  }

  private async keep(order: OrderToPay, checkout: Checkout, endsAt: Date): Promise<string> {
    const kept = await this.database.withTenant(order.tenantId, (tx) =>
      this.save(tx, order, checkout, endsAt),
    );
    // The addresses of two pages may be equal, so they do not tell which one was kept.
    if (!kept?.isNewPage) await this.payments.cancel(checkout.id);
    if (!kept) throw new ConflictError('ORDER_EXPIRED');
    return kept.url;
  }

  /** `null` when the order no longer waits. The lock makes one request save at a time. */
  private async save(
    tx: TenantTransaction,
    { id, totalCents }: OrderToPay,
    checkout: Checkout,
    checkoutExpiresAt: Date,
  ): Promise<{ url: string; isNewPage: boolean } | null> {
    if ((await this.orders.lockStatus(tx, id)) !== 'pending_payment') return null;
    const saved = await this.payments.findPage(tx, id);
    if (saved) return { url: saved.checkoutUrl, isNewPage: false };
    await this.payments.keep(tx, {
      orderId: id,
      amountCents: totalCents,
      checkoutUrl: checkout.url,
      checkoutExpiresAt,
      providerCheckoutId: checkout.id,
    });
    return { url: checkout.url, isNewPage: true };
  }
}
