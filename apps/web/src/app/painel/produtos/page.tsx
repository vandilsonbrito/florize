import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getSessionHeaders, requireStore } from '../../../lib/access';
import { apiFetch } from '../../../lib/api-fetch';
import { DashboardShell } from '../dashboard-shell';
import { AvailabilityProvider } from './availability';
import { EmptyCatalog } from './empty-catalog';
import { listAddress, readListQuery, type ListQuery } from './list-address';
import { NoResults } from './no-results';
import { ProductPages } from './product-pages';
import { ProductSearch } from './product-search';
import { ProductTable } from './product-table';
import type { ProductPage } from './products';
import { ProductsHeader } from './products-header';
import { ProductsSkeleton } from './products-skeleton';
import { SaleSummary } from './sale-summary';
import { SavedToast } from './saved-toast';
import styles from './products.module.css';

export const metadata: Metadata = {
  title: 'Produtos',
};

// As in `produtos/design.md`.
const PAGE_SIZE = 20;

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: PageProps) {
  const { store } = await requireStore();
  const query = readListQuery(await searchParams);

  return (
    <DashboardShell>
      <Suspense fallback={<ProductsSkeleton />}>
        <Products query={query} isOwner={store.role === 'owner'} />
      </Suspense>
      <SavedToast />
    </DashboardShell>
  );
}

async function Products({ query, isOwner }: { query: ListQuery; isOwner: boolean }) {
  const { items, summary, totalItems } = await readProducts(query);
  const pageCount = Math.max(Math.ceil(totalItems / PAGE_SIZE), 1);
  if (query.page > pageCount) redirect(listAddress({ ...query, page: pageCount }));
  const isEmpty = summary.total === 0;

  return (
    <div className={styles.page}>
      <AvailabilityProvider address={listAddress(query)}>
        <ProductsHeader
          subtitle={isEmpty ? undefined : <SaleSummary summary={summary} items={items} />}
          canCreate={isOwner}
        />
        {isEmpty ? (
          <EmptyCatalog />
        ) : (
          <>
            <ProductSearch search={query.search} found={query.search ? totalItems : undefined} />
            {items.length === 0 ? (
              <NoResults search={query.search} />
            ) : (
              <ProductTable products={items} canEdit={isOwner} />
            )}
            {pageCount > 1 && <ProductPages {...query} pageCount={pageCount} />}
          </>
        )}
      </AvailabilityProvider>
    </div>
  );
}

async function readProducts({ search, page }: ListQuery): Promise<ProductPage> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (search) params.set('search', search);
  const response = await apiFetch(`/api/v1/products?${params}`, {
    headers: await getSessionHeaders(),
  });
  if (!response.ok) throw new Error(`GET /products answered ${response.status}`);
  return (await response.json()) as ProductPage;
}
