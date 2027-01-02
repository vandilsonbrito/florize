import { Injectable } from '@nestjs/common';
import type { TenantTransaction, Transaction } from '../../shared/database/database.service.js';
import type { Fulfillment, OrderStatus } from '../domain/next-status.js';

const FIRST_CODE = 1001;

export interface NewOrder {
  slotId: string;
  code: string;
  status: 'pending_payment';
  units: number;
  holdsCapacity: boolean;
  idempotencyKey: string;
  requestHash: Uint8Array<ArrayBuffer>;
  fulfillmentType: 'delivery' | 'pickup';
  itemsTotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  recipientName: string;
  recipientPhone: string | null;
  isBuyerRecipient: boolean;
  deliveryCep?: number;
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string | null;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  createdAt: Date;
  reservationEndsAt: Date;
}

/** What decides whether a person may change an order. */
export interface LockedOrder {
  status: OrderStatus;
  version: number;
  fulfillment: Fulfillment;
}

export interface KeptOrder {
  id: string;
  status: string;
  requestHash: Uint8Array;
  code: string;
  totalCents: number;
  reservationEndsAt: Date;
}

export interface NewOrderItem {
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  message: string | null;
}

/** What the link of an order shows. No delivery address, contact of a person or text of a card. */
const TRACKED = {
  slotId: true,
  code: true,
  status: true,
  fulfillmentType: true,
  items: {
    select: { id: true, productId: true, productName: true, quantity: true, message: true },
    orderBy: { id: 'asc' },
  },
  itemsTotalCents: true,
  deliveryFeeCents: true,
  totalCents: true,
  recipientName: true,
  isBuyerRecipient: true,
  deliveryNeighborhood: true,
} as const;

@Injectable()
export class OrderRepository {
  /** One statement, so that two orders of a store never take the same number. */
  async nextCode({ client, tenantId }: TenantTransaction): Promise<number> {
    const [counter] = await client.$queryRaw<{ code: number }[]>`
      INSERT INTO order_counters (tenant_id, last_code) VALUES (${tenantId}::uuid, ${FIRST_CODE})
      ON CONFLICT (tenant_id) DO UPDATE SET last_code = order_counters.last_code + 1
      RETURNING last_code AS code`;
    return counter!.code;
  }

  findByKey(
    { client, tenantId }: TenantTransaction,
    idempotencyKey: string,
  ): Promise<KeptOrder | null> {
    return client.order.findUnique({
      where: { tenantId_idempotencyKey: { tenantId, idempotencyKey } },
      select: {
        id: true,
        status: true,
        requestHash: true,
        code: true,
        totalCents: true,
        reservationEndsAt: true,
      },
    });
  }

  /** The status, which no other transaction changes until this one ends. */
  async lockStatus({ client, tenantId }: TenantTransaction, id: string): Promise<string | null> {
    const [order] = await client.$queryRaw<{ status: string }[]>`
      SELECT status FROM orders
      WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid FOR UPDATE`;
    return order?.status ?? null;
  }

  /** As `lockStatus`, with what else a change made by a person depends on. */
  async lockForChange(
    { client, tenantId }: TenantTransaction,
    id: string,
  ): Promise<LockedOrder | null> {
    const [order] = await client.$queryRaw<LockedOrder[]>`
      SELECT status, version, fulfillment_type AS fulfillment FROM orders
      WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid FOR UPDATE`;
    return order ?? null;
  }

  async setStatus(
    { client, tenantId }: TenantTransaction,
    id: string,
    status: OrderStatus,
  ): Promise<void> {
    await client.order.update({
      where: { tenantId_id: { tenantId, id } },
      data: { status, version: { increment: 1 } },
      select: { id: true },
    });
  }

  /** `order_links` has no row-level security: it is read before the store is known. */
  findLink(
    { client }: Transaction,
    tokenHash: Uint8Array<ArrayBuffer>,
  ): Promise<{ tenantId: string; orderId: string } | null> {
    const select = { tenantId: true, orderId: true };
    return client.orderLink.findUnique({ where: { tokenHash }, select });
  }

  findTracked({ client, tenantId }: TenantTransaction, id: string) {
    const where = { tenantId_id: { tenantId, id } };
    return client.order.findUniqueOrThrow({ where, select: TRACKED });
  }

  findForEmail({ client, tenantId }: TenantTransaction, id: string) {
    const where = { tenantId_id: { tenantId, id } };
    const items = {
      select: { productName: true, quantity: true },
      orderBy: { id: 'asc' },
    } as const;
    const select = {
      slotId: true,
      code: true,
      status: true,
      fulfillmentType: true,
      buyerEmail: true,
      totalCents: true,
      items,
    };
    return client.order.findUniqueOrThrow({ where, select });
  }

  readPaymentFields(
    { client, tenantId }: TenantTransaction,
    id: string,
  ): Promise<{
    status: string;
    code: string;
    totalCents: number;
    buyerEmail: string;
    reservationEndsAt: Date;
  }> {
    const select = {
      status: true,
      code: true,
      totalCents: true,
      buyerEmail: true,
      reservationEndsAt: true,
    };
    return client.order.findUniqueOrThrow({ where: { tenantId_id: { tenantId, id } }, select });
  }

  async confirm({ client, tenantId }: TenantTransaction, id: string): Promise<void> {
    await client.order.update({
      where: { tenantId_id: { tenantId, id } },
      data: { status: 'confirmed', version: { increment: 1 } },
      select: { id: true },
    });
  }

  /** Keeps the end of the reservation of an order that expires after it. */
  async expire(
    { client, tenantId }: TenantTransaction,
    id: string,
    now: Date,
  ): Promise<{ slotId: string; units: number }> {
    const [order] = await client.$queryRaw<{ slotId: string; units: number }[]>`
      UPDATE orders SET status = 'expired', holds_capacity = false, version = version + 1,
        reservation_ends_at = LEAST(reservation_ends_at, ${now})
      WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid
      RETURNING slot_id AS "slotId", units`;
    return order!;
  }

  async create({ client, tenantId }: TenantTransaction, order: NewOrder): Promise<string> {
    const data = { ...order, tenantId };
    const { id } = await client.order.create({ data, select: { id: true } });
    return id;
  }

  async addItems(
    { client, tenantId }: TenantTransaction,
    orderId: string,
    items: NewOrderItem[],
  ): Promise<void> {
    await client.orderItem.createMany({
      data: items.map((item) => ({ ...item, tenantId, orderId })),
    });
  }

  /** Without an actor, it is the system that changes the status. */
  async addHistory(
    { client, tenantId }: TenantTransaction,
    orderId: string,
    change: { fromStatus?: string; toStatus: string; actorUserId?: string; createdAt: Date },
  ): Promise<void> {
    const data = { ...change, tenantId, orderId };
    await client.orderStatusHistory.create({ data, select: { id: true } });
  }

  async addLink(
    { client, tenantId }: TenantTransaction,
    orderId: string,
    tokenHash: Uint8Array<ArrayBuffer>,
  ): Promise<void> {
    const data = { tokenHash, tenantId, orderId };
    await client.orderLink.create({ data, select: { orderId: true } });
  }
}
