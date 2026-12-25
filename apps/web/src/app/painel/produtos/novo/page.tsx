import type { Metadata } from 'next';
import { requireStore } from '../../../../lib/access';
import { AreaPage } from '../../area-page';
import { DashboardShell } from '../../dashboard-shell';
import { ProductForm } from '../product-form';

export const metadata: Metadata = {
  title: 'Novo produto',
};

export default async function Page() {
  const { store } = await requireStore();
  if (store.role !== 'owner') {
    return <AreaPage title="Novo produto" ownerOnly="o cadastro de produtos" />;
  }

  return (
    <DashboardShell>
      <ProductForm />
    </DashboardShell>
  );
}
