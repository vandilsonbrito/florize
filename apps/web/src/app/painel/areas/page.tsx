import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Áreas de entrega',
};

export default function Page() {
  return <AreaPage title="Áreas de entrega" ownerOnly="as áreas de entrega" />;
}
