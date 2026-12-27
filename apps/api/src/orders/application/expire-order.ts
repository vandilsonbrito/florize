import { Injectable, Logger } from '@nestjs/common';
import { Payments } from '../../payments/index.js';
import { Reservations } from '../../scheduling/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { OrderRepository } from '../infrastructure/order.repository.js';

type Outcome = 'expired' | 'not_waiting' | 'new_page';

/** Gives back the places of an order that was not paid in time, once. */
@Injectable()
export class ExpireOrder {
  private readonly log = new Logger(ExpireOrder.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly payments: Payments,
    private readonly reservations: Reservations,
  ) {}

  /**
   * For an order whose time ended. `false` when a page of payment was saved while this ran: the
   * order is left as it was, because nobody asked the provider about that page.
   */
  async execute(tenantId: string, orderId: string): Promise<boolean> {
    const checkoutId = await this.database.withTenant(tenantId, (tx) =>
      this.payments.findCheckoutId(tx, orderId),
    );
    // No transaction stays open while the provider answers.
    if (checkoutId && (await this.payments.isPaid(checkoutId))) {
      this.log.warn({ tenantId }, 'order paid, not expired');
      return true;
    }
    return this.finish(tenantId, orderId, checkoutId);
  }

  /** For an order too late for a page. `false` when it has one, which keeps it waiting. */
  expireWithoutPage(tenantId: string, orderId: string): Promise<boolean> {
    return this.finish(tenantId, orderId, null);
  }

  private async finish(tenantId: string, orderId: string, asked: string | null): Promise<boolean> {
    const outcome = await this.database.withTenant(tenantId, (tx) =>
      this.expire(tx, orderId, asked),
    );
    if (outcome === 'expired') {
      this.log.log({ tenantId, failure: asked ? 'not_paid' : 'no_page' }, 'order expired');
    }
    return outcome !== 'new_page';
  }

  /** `asked` is the page that the provider was asked about, or `null` if there was none. */
  private async expire(
    tx: TenantTransaction,
    orderId: string,
    asked: string | null,
  ): Promise<Outcome> {
    if ((await this.orders.lockStatus(tx, orderId)) !== 'pending_payment') return 'not_waiting';
    if ((await this.payments.findCheckoutId(tx, orderId)) !== asked) return 'new_page';
    const now = new Date();
    const { slotId, units } = await this.orders.expire(tx, orderId, now);
    await this.reservations.release(tx, slotId, units);
    await this.payments.expire(tx, orderId);
    const change = { fromStatus: 'pending_payment', toStatus: 'expired', createdAt: now };
    await this.orders.addHistory(tx, orderId, change);
    return 'expired';
  }
}
