import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { OrderProductsService } from '../../catalog/index.js';
import { DeliveryLookup, Reservations } from '../../scheduling/index.js';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError } from '../../shared/errors/app-errors.js';
import { createLinkToken, hashLinkToken } from '../../shared/links/link-token.js';
import { OutboxService } from '../../shared/outbox/outbox.service.js';
import { quote, type Quote, type QuoteLine } from '../domain/quote.js';
import { OrderRepository, type NewOrder } from '../infrastructure/order.repository.js';
import type { CreateOrderInput } from './create-order-input.js';

const RESERVATION_MS = 20 * 60 * 1_000;

export interface PlacedOrder {
  id: string;
  code: string;
  totalCents: number;
  reservationEndsAt: Date;
}

type Line = QuoteLine & { message: string | null };

interface Priced {
  lines: Line[];
  totals: Quote;
}

/** Turns a purchase into an order that holds its places, all in one transaction. */
@Injectable()
export class CreateOrder {
  constructor(
    private readonly database: DatabaseService,
    private readonly products: OrderProductsService,
    private readonly delivery: DeliveryLookup,
    private readonly reservations: Reservations,
    private readonly orders: OrderRepository,
    private readonly outbox: OutboxService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  execute(tenantId: string, key: string, request: CreateOrderInput): Promise<PlacedOrder> {
    return this.database.withTenant(tenantId, (tx) => this.create(tx, key, request));
  }

  private async create(
    tx: TenantTransaction,
    key: string,
    request: CreateOrderInput,
  ): Promise<PlacedOrder> {
    // Everything is read before the places are taken: their record stays locked until the end.
    const priced = await this.price(tx, request);
    const units = priced.lines.reduce((sum, line) => sum + line.quantity, 0);
    const slotId = await this.reservations.reserve(tx, { ...request.slot, units });
    const code = String(await this.orders.nextCode(tx));
    const createdAt = new Date();
    const order: NewOrder = {
      slotId,
      code,
      units,
      createdAt,
      idempotencyKey: key,
      requestHash: hashRequest(request),
      status: 'pending_payment',
      holdsCapacity: true,
      reservationEndsAt: new Date(createdAt.getTime() + RESERVATION_MS),
      ...toTotals(priced.totals),
      ...toPeople(request),
      ...toDestination(request),
    };
    return this.save(tx, order, priced.lines);
  }

  /** The lines with what the store says now. It refuses what the customer did not see. */
  private async price(tx: TenantTransaction, request: CreateOrderInput): Promise<Priced> {
    const ids = request.items.map((item) => item.productId);
    const products = await this.products.read(tx, ids);
    const byId = new Map(products.map((product) => [product.id, product]));
    const lines = request.items.map((item) => {
      const { name, priceCents, isOnSale } = byId.get(item.productId)!;
      return { ...item, name, priceCents, isOnSale };
    });
    const { fulfillment, seenFeeCents } = request;
    const feeCents = await this.readFee(tx, request);
    const totals = quote({ lines, fulfillment, feeCents, seenFeeCents });
    refuseChanges(totals);
    return { lines, totals };
  }

  private async readFee(tx: TenantTransaction, request: CreateOrderInput): Promise<number> {
    if (request.fulfillment === 'pickup') {
      if (await this.delivery.isPickupOffered(tx)) return 0;
    } else {
      const answer = await this.delivery.lookup(tx, request.address.cep);
      if (answer.isServed) return answer.feeCents;
    }
    throw new ConflictError('FULFILLMENT_UNAVAILABLE');
  }

  private async save(tx: TenantTransaction, order: NewOrder, lines: Line[]): Promise<PlacedOrder> {
    const id = await this.orders.create(tx, order);
    await this.orders.addItems(tx, id, lines.map(toItem));
    const change = { toStatus: order.status, createdAt: order.createdAt };
    await this.orders.addHistory(tx, id, change);
    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'order', id);
    await this.orders.addLink(tx, id, hashLinkToken(token));
    await this.outbox.add(tx, {
      type: 'order.expire',
      recordId: id,
      tenantId: tx.tenantId,
      availableAt: order.reservationEndsAt,
    });
    const { code, totalCents, reservationEndsAt } = order;
    return { id, code, totalCents, reservationEndsAt };
  }
}

function refuseChanges({ unavailable, priceChanges, feeChange, totalCents }: Quote): void {
  if (unavailable.length > 0) {
    throw new ConflictError('PRODUCT_UNAVAILABLE', { details: { unavailable, totalCents } });
  }
  if (priceChanges.length > 0 || feeChange) {
    const details = { priceChanges, feeChange, totalCents };
    throw new ConflictError('PRICES_CHANGED', { details });
  }
}

/** The same purchase always gives the same hash: the schema fixes the order of the fields. */
export function hashRequest(request: CreateOrderInput): Buffer<ArrayBuffer> {
  return createHash('sha256').update(JSON.stringify(request)).digest();
}

function toTotals({ itemsTotalCents, feeCents, totalCents }: Quote) {
  return { itemsTotalCents, deliveryFeeCents: feeCents, totalCents };
}

function toPeople({ buyer, recipient }: CreateOrderInput) {
  const receiver = recipient ?? buyer;
  return {
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: buyer.phone,
    recipientName: receiver.name,
    recipientPhone: receiver.phone,
    isBuyerRecipient: recipient === null,
  };
}

function toDestination(request: CreateOrderInput) {
  const { fulfillment: fulfillmentType } = request;
  if (request.fulfillment === 'pickup') return { fulfillmentType };
  const { cep, street, number, complement, neighborhood, city } = request.address;
  return {
    fulfillmentType,
    deliveryCep: Number(cep),
    deliveryStreet: street,
    deliveryNumber: number,
    deliveryComplement: complement,
    deliveryNeighborhood: neighborhood,
    deliveryCity: city,
  };
}

function toItem({ productId, name, priceCents, quantity, message }: Line) {
  return { productId, productName: name, unitPriceCents: priceCents, quantity, message };
}
