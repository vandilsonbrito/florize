/** A purchase as the use cases take it, already validated at the border. */
export type CreateOrderInput = {
  items: {
    productId: string;
    quantity: number;
    message: string | null;
    seenPriceCents: number;
  }[];
  slot: { windowId: string; date: string };
  seenFeeCents: number;
  buyer: { name: string; email: string; phone: string };
  /** `null` when the buyer is who receives or picks up. */
  recipient: { name: string; phone: string | null } | null;
} & (
  | {
      fulfillment: 'delivery';
      address: {
        cep: string;
        street: string;
        number: string;
        complement: string | null;
        neighborhood: string;
        city: string;
      };
    }
  | { fulfillment: 'pickup'; address: null }
);
