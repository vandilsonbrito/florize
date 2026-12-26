'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { appendNew } from './append-new';
import { ProductGrid } from './product-grid';
import type { ProductPage } from './storefront-products';
import styles from './storefront.module.css';

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 15_000;

async function fetchPage(slug: string, page: number, pageSize: number): Promise<ProductPage> {
  const response = await fetch(
    `/api/v1/stores/${slug}/products?page=${page}&pageSize=${pageSize}`,
    { signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  if (!response.ok) throw new Error(`The api answered ${response.status} for more products`);
  return (await response.json()) as ProductPage;
}

/** The list of the store, which grows by one page at each use of the button. */
export function MoreProducts({ slug, first }: { slug: string; first: ProductPage }) {
  const [shown, setShown] = useState({ items: first.items, last: first });
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const list = useRef<HTMLDivElement>(null);
  const focusAt = useRef<number>(undefined);
  const { page, pageSize, totalItems } = shown.last;

  // The button may be gone by now: the focus goes to the first arrangement that came, in the same
  // step, or it would be nowhere for an instant.
  useLayoutEffect(() => {
    if (focusAt.current === undefined) return;
    const links = list.current!.querySelectorAll('a');
    links[Math.min(focusAt.current, links.length - 1)]?.focus();
    focusAt.current = undefined;
  }, [shown]);

  async function load() {
    setState('loading');
    try {
      const next = await fetchPage(slug, page + 1, pageSize);
      focusAt.current = shown.items.length;
      setShown({ items: appendNew(shown.items, next.items), last: next });
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  return (
    <div ref={list}>
      <ProductGrid slug={slug} items={shown.items} />
      {page * pageSize < totalItems && (
        <div className={styles.more}>
          {state === 'failed' && (
            <Alert tone="error" title="Não foi possível carregar mais arranjos" />
          )}
          <Button
            variant="outline"
            size="large"
            saving={state === 'loading'}
            savingText="Carregando"
            onClick={() => void load()}
          >
            Ver mais arranjos
          </Button>
        </div>
      )}
    </div>
  );
}
