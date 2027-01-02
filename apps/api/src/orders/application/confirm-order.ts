import { Injectable } from '@nestjs/common';
import { Payments } from '../../payments/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError } from '../../shared/errors/app-errors.js';
import { OutboxService } from '../../shared/outbox/outbox.service.js';
import { OrderRepository } from '../infrastructure/order.repository.js';

const ALREADY_CONFIRMED = ['confirmed', 'in_preparation', 'ready', 'out_for_delivery', 'completed'];

/** Takes a paid order to `confirmed`, once. The places it holds stay as they are. */
@Injectable()
export class ConfirmOrder {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly payments: Payments,
    private readonly outbox: OutboxService,
  ) {}

  execute(tenantId: string, orderId: string): Promise<void> {
    return this.database.withTenant(tenantId, (tx) => this.confirm(tx, orderId));
  }

  /** The lock makes this and the expiry of the order come one after the other. */
  private async confirm(tx: TenantTransaction, orderId: string): Promise<void> {
    const status = await this.orders.lockStatus(tx, orderId);
    if (status && ALREADY_CONFIRMED.includes(status)) return;
    const now = new Date();
    const page = await this.payments.findPage(tx, orderId);
    if (status !== 'pending_payment' || !page || page.checkoutExpiresAt <= now) {
      throw new ConflictError('ORDER_EXPIRED');
    }
    await this.orders.confirm(tx, orderId);
    await this.payments.markPaid(tx, orderId);
    const change = { fromStatus: status, toStatus: 'confirmed', createdAt: now };
    await this.orders.addHistory(tx, orderId, change);
    const email = { type: 'order.confirmed_email', recordId: orderId, tenantId: tx.tenantId };
    await this.outbox.add(tx, email);
  }
}
