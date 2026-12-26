import { notFound } from 'next/navigation';
import { cache } from 'react';
import { apiFetch } from '../../../../../lib/api-fetch';

export interface ShownProduct {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  /** The large ones, in the order of the store. */
  photos: { id: string; url: string }[];
}

// Anything else could change the path of the request.
const PRODUCT_ID = /^[A-Za-z0-9-]+$/;

export const readProduct = cache(async (slug: string, id: string): Promise<ShownProduct> => {
  if (!PRODUCT_ID.test(id)) notFound();

  const response = await apiFetch(`/api/v1/stores/${slug}/products/${id}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The api answered ${response.status} for a product`);
  return (await response.json()) as ShownProduct;
});
