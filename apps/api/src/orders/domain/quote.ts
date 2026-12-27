/** A line of the cart, with what the server says now and what the customer saw. */
export interface QuoteLine {
  productId: string;
  name: string;
  isOnSale: boolean;
  priceCents: number;
  seenPriceCents: number;
  quantity: number;
}

export interface QuoteRequest {
  lines: QuoteLine[];
  fulfillment: 'delivery' | 'pickup';
  /** The fee of the area of the address. A pickup pays none. */
  feeCents: number;
  seenFeeCents: number;
}

export interface Quote {
  /** The totals leave out what is not on sale. */
  itemsTotalCents: number;
  feeCents: number;
  totalCents: number;
  priceChanges: { productId: string; name: string; seenPriceCents: number; priceCents: number }[];
  feeChange: { seenFeeCents: number; feeCents: number } | null;
  unavailable: { productId: string; name: string }[];
}

/**
 * Each value is compared on its own, and not the total: a price that rises and one that falls are
 * still two changes.
 */
export function quote({ lines, fulfillment, feeCents, seenFeeCents }: QuoteRequest): Quote {
  const onSale = lines.filter((line) => line.isOnSale);
  const itemsTotalCents = onSale.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  const fee = fulfillment === 'pickup' ? 0 : feeCents;
  return {
    itemsTotalCents,
    feeCents: fee,
    totalCents: itemsTotalCents + fee,
    priceChanges: onSale
      .filter((line) => line.priceCents !== line.seenPriceCents)
      .map(({ productId, name, seenPriceCents, priceCents }) => ({
        productId,
        name,
        seenPriceCents,
        priceCents,
      })),
    feeChange: fee === seenFeeCents ? null : { seenFeeCents, feeCents: fee },
    unavailable: lines
      .filter((line) => !line.isOnSale)
      .map(({ productId, name }) => ({ productId, name })),
  };
}
