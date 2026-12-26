import { useEffect, useState } from 'react';
import type { CartItem } from '../../../../lib/cart/cart';
import type { ListedProduct, ProductPage } from '../storefront-products';

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

/** What the store sells now, by arrangement. `null` is one that is not on sale any more. */
export type Offers = Map<string, ListedProduct | null>;

export type CheckStatus = 'checking' | 'done' | 'failed';

async function fetchOffers(slug: string, ids: string[], signal: AbortSignal): Promise<Offers> {
  const query = new URLSearchParams({ ids: ids.join(',') });
  const response = await fetch(`/api/v1/stores/${slug}/products?${query}`, { signal });
  if (!response.ok) throw new Error(`The api answered ${response.status} to the check of prices`);
  const { items } = (await response.json()) as ProductPage;
  return new Map(ids.map((id) => [id, items.find((item) => item.id === id) ?? null]));
}

export function usePriceCheck(slug: string, items: CartItem[]) {
  const [offers, setOffers] = useState<Offers>(new Map());
  const [hasFailed, setFailed] = useState(false);
  // Each arrangement once: two lines may have the same one, and the api refuses it twice.
  const wanted = [...new Set(items.map((item) => item.productId))].sort();
  const isDone = wanted.every((id) => offers.has(id));
  const ask = isDone || hasFailed ? '' : wanted.join(',');

  useEffect(() => {
    if (!ask) return;
    const question = new AbortController();
    const signal = AbortSignal.any([question.signal, AbortSignal.timeout(TIMEOUT_MS)]);
    // Once the cart asks another thing, this answer does not count.
    fetchOffers(slug, ask.split(','), signal).then(
      (answer) => !question.signal.aborted && setOffers(answer),
      () => !question.signal.aborted && setFailed(true),
    );
    return () => question.abort();
  }, [slug, ask]);

  let status: CheckStatus = isDone ? 'done' : 'checking';
  if (hasFailed) status = 'failed';
  return { offers, status, retry: () => setFailed(false) };
}
