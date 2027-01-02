import { Injectable } from '@nestjs/common';
import { OrderProductsService } from '../../catalog/index.js';
import { Reservations, type SlotTime } from '../../scheduling/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { NotFoundError } from '../../shared/errors/app-errors.js';
import { MembershipsService } from '../../tenants/index.js';
import { OrderPanelRepository } from '../infrastructure/order-panel.repository.js';
import { toOrderDetails, type OrderDetails } from './order-details.js';

/** All about one order: what was bought, who takes part, where it goes and what happened. */
@Injectable()
export class ReadOrder {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderPanelRepository,
    private readonly reservations: Reservations,
    private readonly products: OrderProductsService,
    private readonly memberships: MembershipsService,
  ) {}

  async execute(tenantId: string, orderId: string): Promise<OrderDetails> {
    const found = await this.database.withTenant(tenantId, (tx) => this.read(tx, orderId));
    const productIds = found.order.items.map(({ productId }) => productId);
    const actorIds = found.history.flatMap(({ actorUserId }) => actorUserId ?? []);
    const photoUrls = await this.products.findPhotoUrls(tenantId, productIds);
    const names = await this.memberships.findNames(actorIds);
    return toOrderDetails({ ...found, photoUrls, names });
  }

  private async read(tx: TenantTransaction, orderId: string) {
    const order = await this.orders.find(tx, orderId);
    if (!order) throw new NotFoundError();
    const time: SlotTime = await this.reservations.findTime(tx, order.slotId);
    const history = await this.orders.listHistory(tx, orderId);
    return { order, time, history };
  }
}
