import { PaymentProvider, type Checkout, type CheckoutRequest } from '../src/payments/index.js';

/** A provider that answers what each test chooses, and keeps what it was asked. */
export class FakePaymentProvider extends PaymentProvider {
  /** What happens when a page is asked for. */
  opening: 'created' | 'failure' | 'silence' = 'created';
  isAnswerPaid = false;
  /** What happens when it is asked if a page was paid. */
  checking: 'answer' | 'failure' | 'silence' = 'answer';
  readonly checked: string[] = [];
  readonly requests: CheckoutRequest[] = [];
  readonly cancelled: string[] = [];

  reset(): void {
    this.opening = 'created';
    this.isAnswerPaid = false;
    this.checking = 'answer';
    this.checked.length = 0;
    this.requests.length = 0;
    this.cancelled.length = 0;
  }

  createCheckout(request: CheckoutRequest): Promise<Checkout> {
    this.requests.push(request);
    if (this.opening === 'failure') return Promise.reject(new Error('the provider failed'));
    if (this.opening === 'silence') return new Promise(() => {});
    const id = `fake_${this.requests.length}`;
    return Promise.resolve({ id, url: `https://pay.example.com/${id}` });
  }

  isPaid(id: string): Promise<boolean> {
    this.checked.push(id);
    if (this.checking === 'failure') return Promise.reject(new Error('the provider failed'));
    if (this.checking === 'silence') return new Promise(() => {});
    return Promise.resolve(this.isAnswerPaid);
  }

  cancel(id: string): Promise<void> {
    this.cancelled.push(id);
    return Promise.resolve();
  }
}
