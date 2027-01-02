import { apiFetch } from '../../../lib/api-fetch';
import type { BrandColor } from '../../../lib/brand-colors';
import { isLinkToken } from '../../../lib/link-token';
import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';

export interface TrackedItem {
  id: string;
  productName: string;
  quantity: number;
  hasMessage: boolean;
  /** `null` when the product has no photo anymore. */
  photoUrl: string | null;
}

/** What `GET /order-links/{token}` answers. */
export interface Tracking {
  /** Names the order, as "1042". */
  code: string;
  status: OrderStatus;
  fulfillment: FulfillmentType;
  date: string;
  startsAt: string;
  endsAt: string;
  items: TrackedItem[];
  itemsTotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  recipientName: string;
  isBuyerRecipient: boolean;
  /** `null` in a pickup. */
  neighborhood: string | null;
  /** The newest first. */
  history: { status: OrderStatus; at: string }[];
  store: {
    slug: string;
    name: string;
    timezone: string;
    /** `null` for both once an unpublished store takes them away. */
    phone: string | null;
    pickupAddress: string | null;
    /** `null` without a logo: the name takes its place. */
    logoUrl: string | null;
    brandColor: BrandColor;
  };
}

/** `null` for a link that does not exist. The token never goes into an error. */
export async function readTracking(token: string): Promise<Tracking | null> {
  if (!isLinkToken(token)) return null;

  const response = await apiFetch(`/api/v1/order-links/${token}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The api answered ${response.status} for an order`);
  return (await response.json()) as Tracking;
}
