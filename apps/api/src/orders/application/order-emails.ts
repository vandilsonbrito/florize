import { Injectable } from '@nestjs/common';
import { Reservations, type SlotTime } from '../../scheduling/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { StoresService } from '../../tenants/index.js';
import { OrderRepository } from '../infrastructure/order.repository.js';

export interface OrderEmail extends SlotTime {
  code: string;
  buyerEmail: string;
  fulfillment: string;
  items: { productName: string; quantity: number }[];
  totalCents: number;
  storeName: string;
  /** `null` in a delivery. */
  pickupAddress: string | null;
}

/** What the e-mails of an order write, read when they are sent. */
@Injectable()
export class OrderEmails {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly reservations: Reservations,
    private readonly stores: StoresService,
  ) {}

  /** `null` for a cancelled order, which has nothing to announce. */
  async find(tenantId: string, orderId: string): Promise<OrderEmail | null> {
    const found = await this.database.withTenant(tenantId, (tx) => this.read(tx, orderId));
    if (!found) return null;
    const { order, time } = found;
    const { name, pickupAddress } = await this.stores.findContact(tenantId);
    return {
      ...time,
      code: order.code,
      buyerEmail: order.buyerEmail,
      fulfillment: order.fulfillmentType,
      items: order.items,
      totalCents: order.totalCents,
      storeName: name,
      pickupAddress: order.fulfillmentType === 'pickup' ? pickupAddress : null,
    };
  }

  private async read(tx: TenantTransaction, orderId: string) {
    const order = await this.orders.findForEmail(tx, orderId);
    if (order.status === 'cancelled') return null;
    const time: SlotTime = await this.reservations.findTime(tx, order.slotId);
    return { order, time };
  }
}
