import { apiFetch } from '../../../../lib/api-fetch';
import type { ListedProduct, ProductPage } from '../storefront-products';

const SUGGESTED = 2;

/** For an empty cart. They are not worth losing the cart over when they do not load. */
export async function readSuggestions(slug: string): Promise<ListedProduct[]> {
  try {
    const response = await apiFetch(`/api/v1/stores/${slug}/products?page=1&pageSize=${SUGGESTED}`);
    return response.ok ? ((await response.json()) as ProductPage).items : [];
  } catch {
    return [];
  }
}
