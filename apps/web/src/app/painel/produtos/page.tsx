import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getSessionHeaders, requireStore } from '../../../lib/access';
import { apiFetch } from '../../../lib/api-fetch';
import { DashboardShell } from '../dashboard-shell';
import { describeSummary } from './describe-products';
import { EmptyCatalog } from './empty-catalog';
import { ProductTable } from './product-table';
import type { ProductPage } from './products';
import { ProductsHeader } from './products-header';
import { ProductsSkeleton } from './products-skeleton';
import styles from './products.module.css';

export const metadata: Metadata = {
  title: 'Produtos',
};

// As in `produtos/design.md`.
const PAGE_SIZE = 20;

export default async function Page() {
  const { store } = await requireStore();

  return (
    <DashboardShell>
      <Suspense fallback={<ProductsSkeleton />}>
        <Products isOwner={store.role === 'owner'} />
      </Suspense>
    </DashboardShell>
  );
}

async function Products({ isOwner }: { isOwner: boolean }) {
  const { items, summary } = await readProducts();
  const isEmpty = summary.total === 0;

  return (
    <div className={styles.page}>
      <ProductsHeader
        subtitle={isEmpty ? undefined : describeSummary(summary)}
        canCreate={isOwner}
      />
      {isEmpty ? <EmptyCatalog /> : <ProductTable products={items} canEdit={isOwner} />}
    </div>
  );
}

async function readProducts(): Promise<ProductPage> {
  const response = await apiFetch(`/api/v1/products?page=1&pageSize=${PAGE_SIZE}`, {
    headers: await getSessionHeaders(),
  });
  if (!response.ok) throw new Error(`GET /products answered ${response.status}`);
  return (await response.json()) as ProductPage;
}
