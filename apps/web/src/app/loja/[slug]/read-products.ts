import { notFound } from 'next/navigation';
import { apiFetch } from '../../../lib/api-fetch';
import { PAGE_SIZE, type ProductPage } from './storefront-products';

export async function readProducts(slug: string): Promise<ProductPage> {
  const response = await apiFetch(`/api/v1/stores/${slug}/products?page=1&pageSize=${PAGE_SIZE}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The api answered ${response.status} for the products`);
  return (await response.json()) as ProductPage;
}
