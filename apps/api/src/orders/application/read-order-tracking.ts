import { Injectable } from '@nestjs/common';
import { OrderProductsService } from '../../catalog/index.js';
import { Reservations, type SlotTime } from '../../scheduling/index.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { NotFoundError } from '../../shared/errors/app-errors.js';
import { hashLinkToken } from '../../shared/links/link-token.js';
import { PhotosService } from '../../shared/photos/photos.service.js';
import { StoresService, type StoreContact } from '../../tenants/index.js';
import { OrderPanelRepository } from '../infrastructure/order-panel.repository.js';
import { OrderRepository } from '../infrastructure/order.repository.js';

export interface OrderTracking extends SlotTime {
  code: string;
  status: string;
  fulfillment: string;
  items: {
    id: string;
    productName: string;
    quantity: number;
    /** The text of the card never leaves: who got the link forwarded would read it. */
    hasMessage: boolean;
    photoUrl: string | null;
  }[];
  itemsTotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  recipientName: string;
  isBuyerRecipient: boolean;
  /** `null` in a pickup. */
  neighborhood: string | null;
  /** From the newest change, without who made it. */
  history: { status: string; at: Date }[];
  /** As the store is now. `pickupAddress` is `null` in a delivery. */
  store: Omit<StoreContact, 'logoPhotoId'> & { logoUrl: string | null };
}

/** Shows how an order goes to who has its link. */
@Injectable()
export class ReadOrderTracking {
  constructor(
    private readonly database: DatabaseService,
    private readonly orders: OrderRepository,
    private readonly panel: OrderPanelRepository,
    private readonly reservations: Reservations,
    private readonly products: OrderProductsService,
    private readonly stores: StoresService,
    private readonly photos: PhotosService,
  ) {}

  async execute(token: string): Promise<OrderTracking> {
    const link = await this.database.inTransaction((tx) =>
      this.orders.findLink(tx, hashLinkToken(token)),
    );
    if (!link) throw new NotFoundError();
    const { order, time, history } = await this.database.withTenant(link.tenantId, (tx) =>
      this.read(tx, link.orderId),
    );
    const productIds = order.items.map(({ productId }) => productId);
    const photoUrls = await this.products.findPhotoUrls(link.tenantId, productIds);
    const isPickup = order.fulfillmentType === 'pickup';
    return {
      code: order.code,
      status: order.status,
      fulfillment: order.fulfillmentType,
      ...time,
      items: order.items.map(({ productId, message, ...item }) => ({
        ...item,
        hasMessage: message !== null,
        photoUrl: photoUrls.get(productId) ?? null,
      })),
      itemsTotalCents: order.itemsTotalCents,
      deliveryFeeCents: order.deliveryFeeCents,
      totalCents: order.totalCents,
      recipientName: order.recipientName,
      isBuyerRecipient: order.isBuyerRecipient,
      neighborhood: order.deliveryNeighborhood,
      history: history.map(({ toStatus, createdAt }) => ({ status: toStatus, at: createdAt })),
      store: await this.findStore(link.tenantId, isPickup),
    };
  }

  /** The address to fetch at is only for a pickup: in a delivery it may be the home of a person. */
  private async findStore(tenantId: string, isPickup: boolean): Promise<OrderTracking['store']> {
    const { logoPhotoId, pickupAddress, ...store } = await this.stores.findContact(tenantId);
    const logoUrl = await this.photos.findLogoUrl(tenantId, logoPhotoId);
    return { ...store, logoUrl, pickupAddress: isPickup ? pickupAddress : null };
  }

  private async read(tx: TenantTransaction, orderId: string) {
    const order = await this.orders.findTracked(tx, orderId);
    const time: SlotTime = await this.reservations.findTime(tx, order.slotId);
    const history = await this.panel.listHistory(tx, orderId);
    return { order, time, history };
  }
}
