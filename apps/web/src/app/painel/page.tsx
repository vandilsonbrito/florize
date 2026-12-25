import { redirect } from 'next/navigation';
import { requireStore } from '../../lib/access';

export default async function Page() {
  await requireStore();
  redirect('/painel/pedidos');
}
