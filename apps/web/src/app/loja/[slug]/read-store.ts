import { notFound } from 'next/navigation';
import { cache } from 'react';
import { apiFetch } from '../../../lib/api-fetch';
import type { BrandColor } from '../../../lib/brand-colors';

export interface Store {
  id: string;
  name: string;
  /** Only digits, with the area code. */
  phone: string | null;
  /** `null` with the pickup off or without an address. */
  pickupAddress: string | null;
  /** `null` without a logo: the name takes its place. */
  logoUrl: string | null;
  brandColor: BrandColor;
  /** With at least one active delivery area. */
  isDeliveryOffered: boolean;
  /** Nothing is charged: the api runs without the payment provider. */
  isPaymentSimulated: boolean;
}

// The rule of the api. Anything else could change the path of the request.
const SLUG = /^[a-z0-9-]+$/;

/**
 * The published store of the address, asked once for each visit. Every page calls it, and not only
 * the layout: going from one page to another does not run the layout again.
 */
export const readStore = cache(async (slug: string): Promise<Store> => {
  if (!SLUG.test(slug)) notFound();

  const response = await apiFetch(`/api/v1/stores/${slug}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The api answered ${response.status} for a store`);
  // Only what the pages use goes on to the browser.
  const store = (await response.json()) as Store;
  const { id, name, phone, pickupAddress, logoUrl, brandColor } = store;
  const { isDeliveryOffered, isPaymentSimulated } = store;
  const brand = { logoUrl, brandColor };
  return { id, name, phone, pickupAddress, ...brand, isDeliveryOffered, isPaymentSimulated };
});
