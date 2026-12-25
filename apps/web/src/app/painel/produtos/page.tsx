import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Produtos',
};

export default function Page() {
  return <AreaPage title="Produtos" />;
}
