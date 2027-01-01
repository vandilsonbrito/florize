import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';

/** What the line of an order shows in the panel. */
const LINE = {
  id: true,
  slotId: true,
  code: true,
  version: true,
  status: true,
  units: true,
  fulfillmentType: true,
  recipientName: true,
  deliveryNeighborhood: true,
  reservationEndsAt: true,
  items: {
    select: { productId: true, productName: true, quantity: true, message: true },
    orderBy: { id: 'asc' },
  },
} as const;

/** The orders as the store reads them. */
@Injectable()
export class OrderPanelRepository {
  /** In the order they were made, so that a new one never pushes another out of a block. */
  listBySlots(
    { client, tenantId }: TenantTransaction,
    slotIds: string[],
    page: { skip: number; take: number },
  ) {
    return client.order.findMany({
      where: { tenantId, slotId: { in: slotIds } },
      select: LINE,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      ...page,
    });
  }

  countBySlots({ client, tenantId }: TenantTransaction, slotIds: string[]): Promise<number> {
    return client.order.count({ where: { tenantId, slotId: { in: slotIds } } });
  }
}
