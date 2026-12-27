import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../../shared/config/env.js';
import { DatabaseService } from '../../shared/database/database.service.js';
import {
  AppError,
  ConflictError,
  NotFoundError,
  TooManyAttemptsError,
  UnprocessableError,
} from '../../shared/errors/app-errors.js';
import { createLinkToken } from '../../shared/links/link-token.js';
import { StoresService } from '../../tenants/index.js';
import { OrderRepository } from '../infrastructure/order.repository.js';
import type { CreateOrderInput } from '../presentation/create-order.schema.js';
import { CreateOrder, hashRequest, type PlacedOrder } from './create-order.js';
import { OrderAttempts } from './order-attempts.js';

export interface Purchase {
  /** The address of the store. */
  slug: string;
  /** What tells a repeated purchase from a new one. */
  key: string;
  /** Who is buying, for the limit of purchases. */
  ip: string;
  request: CreateOrderInput;
}

interface Store {
  tenantId: string;
  isPublished: boolean;
}

/** The order that the key of a purchase already made. */
interface MadeOrder {
  id: string;
  status: string;
  isSamePurchase: boolean;
}

/** Answers a purchase: with a new order, or with the one that it already made. */
@Injectable()
export class PlaceOrder {
  private readonly log = new Logger(PlaceOrder.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoresService,
    private readonly attempts: OrderAttempts,
    private readonly createOrder: CreateOrder,
    private readonly orders: OrderRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async execute(purchase: Purchase): Promise<PlacedOrder> {
    const store = await this.stores.findBySlug(purchase.slug);
    try {
      return await this.answer(store, purchase);
    } catch (error) {
      if (error instanceof AppError) {
        this.log.warn({ tenantId: store?.tenantId, failure: error.code }, 'order refused');
      }
      throw error;
    }
  }

  private async answer(store: Store | null, purchase: Purchase): Promise<PlacedOrder> {
    try {
      return await this.attempts.run(purchase.ip, (countAttempt) =>
        this.attempt(store, purchase, countAttempt),
      );
    } catch (error) {
      if (!store || !(error instanceof TooManyAttemptsError)) throw error;
      // A repetition is not an attempt, so the limit does not keep the order from who made it.
      const made = await this.findMade(store, purchase);
      if (!made?.isSamePurchase) throw error;
      return this.repeat(made);
    }
  }

  /** Counts every purchase but the repetition of one, whether it is accepted or not. */
  private async attempt(
    store: Store | null,
    purchase: Purchase,
    countAttempt: () => void,
  ): Promise<PlacedOrder> {
    if (!store) {
      countAttempt();
      throw new NotFoundError();
    }
    let made = await this.findMade(store, purchase);
    if (!made) {
      try {
        const order = await this.createNew(store, purchase);
        countAttempt();
        return order;
      } catch (error) {
        // The same purchase may have been saved while this one was being refused, such as by a
        // click that came from another address.
        made = await this.findMade(store, purchase);
        if (!made) {
          countAttempt();
          throw error;
        }
      }
    }
    if (!made.isSamePurchase) countAttempt();
    return this.repeat(made);
  }

  private async createNew(store: Store, { key, request }: Purchase): Promise<PlacedOrder> {
    // Only a new order needs the store on the air: a repeated one was made while it was.
    if (!store.isPublished) throw new NotFoundError();
    const order = await this.createOrder.execute(store.tenantId, key, request);
    this.log.log({ tenantId: store.tenantId }, 'order created');
    return order;
  }

  private async findMade(
    { tenantId }: Store,
    { key, request }: Purchase,
  ): Promise<MadeOrder | null> {
    const order = await this.database.withTenant(tenantId, (tx) => this.orders.findByKey(tx, key));
    if (!order) return null;
    const { id, status, requestHash } = order;
    return { id, status, isSamePurchase: hashRequest(request).equals(requestHash) };
  }

  private repeat({ id, status, isSamePurchase }: MadeOrder): PlacedOrder {
    if (!isSamePurchase) throw new UnprocessableError('IDEMPOTENCY_KEY_REUSED');
    if (status === 'expired') throw new ConflictError('ORDER_EXPIRED');
    return { token: createLinkToken(this.env.LINK_TOKEN_SECRET, 'order', id) };
  }
}
