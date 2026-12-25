import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Pedidos',
};

export default function Page() {
  return <AreaPage title="Pedidos" />;
}
