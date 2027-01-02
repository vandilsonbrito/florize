import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../../shared/errors/app-errors.js';
import { OutboxService } from '../../shared/outbox/outbox.service.js';
import { MembershipsService } from '../../tenants/index.js';
import { getNextStatus, type OrderStatus } from '../domain/next-status.js';
import { OrderPanelRepository } from '../infrastructure/order-panel.repository.js';
import { OrderRepository, type LockedOrder } from '../infrastructure/order.repository.js';

export interface StatusChange {
  /** The one that the screen of who asks was showing. */
  version: number;
  status: OrderStatus;
  userId: string;
}

/** What happened to an order since the screen read it. */
interface Newer {
  order: LockedOrder;
  actorUserId: string | null;
  changedAt: Date;
}

/** Takes an order to its next step, once, and only from a screen that is up to date. */
@Injectable()
export class AdvanceOrder {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly panel: OrderPanelRepository,
    private readonly memberships: MembershipsService,
    private readonly outbox: OutboxService,
  ) {}

  async execute(tenantId: string, orderId: string, change: StatusChange): Promise<void> {
    const newer = await this.database.withTenant(tenantId, (tx) =>
      this.advance(tx, orderId, change),
    );
    if (newer) throw await this.refusalOf(newer);
  }

  /** The lock makes two changes of one order come one after the other. */
  private async advance(
    tx: TenantTransaction,
    orderId: string,
    { version, status, userId }: StatusChange,
  ): Promise<Newer | null> {
    const order = await this.orders.lockForChange(tx, orderId);
    if (!order) throw new NotFoundError();
    if (order.version !== version) return this.findNewer(tx, orderId, order);
    if (getNextStatus(order.status, order.fulfillment) !== status) {
      throw new ConflictError('INVALID_STATUS_CHANGE');
    }
    await this.orders.setStatus(tx, orderId, status);
    const step = { fromStatus: order.status, toStatus: status, actorUserId: userId };
    await this.orders.addHistory(tx, orderId, { ...step, createdAt: new Date() });
    if (status === 'out_for_delivery') await this.scheduleNotice(tx, orderId);
    return null;
  }

  private scheduleNotice(tx: TenantTransaction, orderId: string): Promise<void> {
    const email = { type: 'order.dispatched_email', recordId: orderId, tenantId: tx.tenantId };
    return this.outbox.add(tx, email);
  }

  private async findNewer(
    tx: TenantTransaction,
    orderId: string,
    order: LockedOrder,
  ): Promise<Newer> {
    const [last] = await this.panel.listHistory(tx, orderId);
    return { order, actorUserId: last!.actorUserId, changedAt: last!.createdAt };
  }

  /** The name is read after the transaction, which must not wait for a second connection. */
  private async refusalOf({ order, actorUserId, changedAt }: Newer): Promise<ConflictError> {
    const names = await this.memberships.findNames(actorUserId ? [actorUserId] : []);
    const actorName = actorUserId ? names.get(actorUserId)! : null;
    const { version, status } = order;
    return new ConflictError('ORDER_CHANGED', {
      details: { version, status, actorName, changedAt },
    });
  }
}
