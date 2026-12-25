import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Equipe',
};

export default function Page() {
  return <AreaPage title="Equipe" ownerOnly="a equipe" />;
}
