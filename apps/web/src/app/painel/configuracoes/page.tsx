import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Configurações',
};

export default function Page() {
  return <AreaPage title="Configurações" ownerOnly="as configurações" />;
}
