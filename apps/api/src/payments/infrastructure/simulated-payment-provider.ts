import { randomUUID } from 'node:crypto';
import {
  PaymentProvider,
  type Checkout,
  type CheckoutRequest,
} from '../domain/payment-provider.js';

/** No money moves. It keeps nothing, so nothing is ever paid. */
export class SimulatedPaymentProvider extends PaymentProvider {
  createCheckout({ returnUrl }: CheckoutRequest): Promise<Checkout> {
    return Promise.resolve({ id: `sim_${randomUUID()}`, url: returnUrl });
  }

  isPaid(): Promise<boolean> {
    return Promise.resolve(false);
  }

  cancel(): Promise<void> {
    return Promise.resolve();
  }
}
