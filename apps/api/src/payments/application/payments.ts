import { setTimeout } from 'node:timers/promises';
import { Injectable, Logger } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import { UnavailableError } from '../../shared/errors/app-errors.js';
import {
  PaymentProvider,
  type Checkout,
  type CheckoutRequest,
} from '../domain/payment-provider.js';
import {
  PaymentRepository,
  type NewPayment,
  type Page,
} from '../infrastructure/payment.repository.js';

const PROVIDER_TIMEOUT_MS = 10_000;

/** What the other modules do with a payment. `open` and `cancel` go to the network. */
@Injectable()
export class Payments {
  private readonly log = new Logger(Payments.name);

  constructor(
    private readonly provider: PaymentProvider,
    private readonly payments: PaymentRepository,
  ) {}

  async open(request: CheckoutRequest): Promise<Checkout> {
    try {
      return await inTime(this.provider.createCheckout(request));
    } catch (error) {
      this.log.error({ err: error }, 'checkout not created');
      throw new UnavailableError('PAYMENT_PROVIDER_UNAVAILABLE');
    }
  }

  /** For a page that nobody was given, so a failure only needs to be written down. */
  async cancel(id: string): Promise<void> {
    try {
      await inTime(this.provider.cancel(id));
    } catch (error) {
      this.log.error({ err: error }, 'checkout not cancelled');
    }
  }

  findPage(tx: TenantTransaction, orderId: string): Promise<Page | null> {
    return this.payments.findByOrder(tx, orderId);
  }

  keep(tx: TenantTransaction, payment: NewPayment): Promise<void> {
    return this.payments.add(tx, payment);
  }
}

async function inTime<T>(answer: Promise<T>): Promise<T> {
  const done = new AbortController();
  const timeout = setTimeout(PROVIDER_TIMEOUT_MS, null, { signal: done.signal }).then(() => {
    throw new Error('the payment provider took too long');
  });
  try {
    return await Promise.race([answer, timeout]);
  } finally {
    done.abort();
  }
}
