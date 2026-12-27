import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService } from '../../shared/database/database.service.js';
import {
  AppError,
  ConflictError,
  NotFoundError,
  UnprocessableError,
} from '../../shared/errors/app-errors.js';
import { createLinkToken } from '../../shared/links/link-token.js';
import { StoresService } from '../../tenants/index.js';
import { OrderRepository } from '../infrastructure/order.repository.js';
import type { CreateOrderInput } from '../presentation/create-order.schema.js';
import { CreateOrder, hashRequest, type PlacedOrder } from './create-order.js';

export interface Purchase {
  /** The address of the store. */
  slug: string;
  /** What tells a repeated purchase from a new one. */
  key: string;
  request: CreateOrderInput;
}

interface Store {
  tenantId: string;
  isPublished: boolean;
}

/** Answers a purchase: with a new order, or with the one that it already made. */
@Injectable()
export class PlaceOrder {
  private readonly log = new Logger(PlaceOrder.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoresService,
    private readonly createOrder: CreateOrder,
    private readonly orders: OrderRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async execute({ slug, key, request }: Purchase): Promise<PlacedOrder> {
    const store = await this.stores.findBySlug(slug);
    if (!store) throw new NotFoundError();
    try {
      return (
        (await this.findRepeated(store, key, request)) ??
        (await this.createNew(store, key, request))
      );
    } catch (error) {
      if (error instanceof AppError) {
        this.log.warn({ tenantId: store.tenantId, failure: error.code }, 'order refused');
      }
      throw error;
    }
  }

  private async createNew(
    store: Store,
    key: string,
    request: CreateOrderInput,
  ): Promise<PlacedOrder> {
    try {
      // Only a new order needs the store on the air: a repeated one was made while it was.
      if (!store.isPublished) throw new NotFoundError();
      const order = await this.createOrder.execute(store.tenantId, key, request);
      this.log.log({ tenantId: store.tenantId }, 'order created');
      return order;
    } catch (error) {
      // The same purchase may have been saved while this one was being refused, such as by a
      // double click on the last places.
      const repeated = await this.findRepeated(store, key, request);
      if (repeated) return repeated;
      throw error;
    }
  }

  private async findRepeated(
    { tenantId }: Store,
    key: string,
    request: CreateOrderInput,
  ): Promise<PlacedOrder | null> {
    const order = await this.database.withTenant(tenantId, (tx) => this.orders.findByKey(tx, key));
    if (!order) return null;
    if (!hashRequest(request).equals(order.requestHash)) {
      throw new UnprocessableError('IDEMPOTENCY_KEY_REUSED');
    }
    if (order.status === 'expired') throw new ConflictError('ORDER_EXPIRED');
    return { token: createLinkToken(this.env.LINK_TOKEN_SECRET, 'order', order.id) };
  }
}
