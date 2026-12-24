/** `orders.status` in the database. */
export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'in_preparation'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'expired'
  | 'cancelled';

/** The values of `payments.status` about a refund. */
export type RefundStatus = 'refund_pending' | 'refunded' | 'refund_failed';

/** How the customer gets the order. */
export type FulfillmentType = 'delivery' | 'pickup';
