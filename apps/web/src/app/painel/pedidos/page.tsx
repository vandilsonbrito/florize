import type { Metadata } from 'next';
import { requireStore } from '../../../lib/access';

export const metadata: Metadata = {
  title: 'Pedidos',
};

export default async function Page() {
  await requireStore();
  return (
    <main>
      <h1>Pedidos</h1>
    </main>
  );
}
