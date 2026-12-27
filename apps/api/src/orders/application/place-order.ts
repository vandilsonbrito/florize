import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../shared/database/database.service.js';
import {
  AppError,
  ConflictError,
  NotFoundError,
  TooManyAttemptsError,
  UnprocessableError,
} from '../../shared/errors/app-errors.js';
import { StoresService } from '../../tenants/index.js';
import { OrderRepository } from '../infrastructure/order.repository.js';
import type { CreateOrderInput } from './create-order-input.js';
import { CreateOrder, hashRequest, type PlacedOrder } from './create-order.js';
import { OpenPayment } from './open-payment.js';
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
interface MadeOrder extends PlacedOrder {
  status: string;
  isSamePurchase: boolean;
}

/** Answers a purchase with the page to pay it: of a new order, or of the one it already made. */
@Injectable()
export class PlaceOrder {
  private readonly log = new Logger(PlaceOrder.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoresService,
    private readonly attempts: OrderAttempts,
    private readonly createOrder: CreateOrder,
    private readonly orders: OrderRepository,
    private readonly openPayment: OpenPayment,
  ) {}

  async execute(purchase: Purchase): Promise<{ paymentUrl: string }> {
    const store = await this.stores.findBySlug(purchase.slug);
    try {
      const order = await this.place(store, purchase);
      // Out of the limit of the address, which would wait for the provider.
      return { paymentUrl: await this.openPayment.execute({ ...order, slug: purchase.slug }) };
    } catch (error) {
      if (error instanceof AppError) {
        this.log.warn({ tenantId: store?.tenantId, failure: error.code }, 'order refused');
      }
      throw error;
    }
  }

  private async place(
    store: Store | null,
    purchase: Purchase,
  ): Promise<PlacedOrder & { tenantId: string }> {
    try {
      return await this.attempts.run(purchase.ip, (countAttempt) =>
        this.attempt(store, purchase, countAttempt),
      );
    } catch (error) {
      if (!store || !(error instanceof TooManyAttemptsError)) throw error;
      // A repetition is not an attempt, so the limit does not keep the order from who made it.
      const made = await this.findMade(store, purchase);
      if (!made?.isSamePurchase) throw error;
      return this.repeat(store, made);
    }
  }

  /** Counts every purchase but the repetition of one, whether it is accepted or not. */
  private async attempt(
    store: Store | null,
    purchase: Purchase,
    countAttempt: () => void,
  ): Promise<PlacedOrder & { tenantId: string }> {
    if (!store) {
      countAttempt();
      throw new NotFoundError();
    }
    let made = await this.findMade(store, purchase);
    if (!made) {
      try {
        const order = await this.createNew(store, purchase);
        countAttempt();
        return { ...order, tenantId: store.tenantId };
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
    return this.repeat(store, made);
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
    const { requestHash, ...made } = order;
    return { ...made, isSamePurchase: hashRequest(request).equals(requestHash) };
  }

  private repeat(
    { tenantId }: Store,
    { status, isSamePurchase, ...order }: MadeOrder,
  ): PlacedOrder & { tenantId: string } {
    if (!isSamePurchase) throw new UnprocessableError('IDEMPOTENCY_KEY_REUSED');
    if (status === 'expired') throw new ConflictError('ORDER_EXPIRED');
    return { ...order, tenantId };
  }
}
