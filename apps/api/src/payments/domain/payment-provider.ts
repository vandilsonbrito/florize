export interface CheckoutRequest {
  amountCents: number;
  /** The number of the order, which the page of payment shows. */
  code: string;
  /** How long the page takes payments. */
  minutes: number;
  /** Where the customer comes back to. */
  returnUrl: string;
}

export interface Checkout {
  id: string;
  /** The page of payment. */
  url: string;
}

/** The only way to the payments. An abstract class, so that it can be injected by its name. */
export abstract class PaymentProvider {
  abstract createCheckout(request: CheckoutRequest): Promise<Checkout>;
  abstract isPaid(id: string): Promise<boolean>;
  abstract cancel(id: string): Promise<void>;
}
