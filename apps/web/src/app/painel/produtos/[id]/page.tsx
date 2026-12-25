import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionHeaders, requireStore } from '../../../../lib/access';
import { apiFetch } from '../../../../lib/api-fetch';
import { AreaPage } from '../../area-page';
import { DashboardShell } from '../../dashboard-shell';
import { ProductForm } from '../product-form';
import type { Product } from '../products';

export const metadata: Metadata = {
  title: 'Editar produto',
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { store } = await requireStore();
  // Before any question about the product, which only the owner may ask.
  if (store.role !== 'owner') {
    return <AreaPage title="Editar produto" ownerOnly="o cadastro de produtos" />;
  }

  const product = await readProduct((await params).id);
  return (
    <DashboardShell>
      <ProductForm key={product.id} product={product} />
    </DashboardShell>
  );
}

async function readProduct(id: string): Promise<Product> {
  const response = await apiFetch(`/api/v1/products/${encodeURIComponent(id)}`, {
    headers: await getSessionHeaders(),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`GET /products/{id} answered ${response.status}`);
  return (await response.json()) as Product;
}
