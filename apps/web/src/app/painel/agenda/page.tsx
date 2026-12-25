import type { Metadata } from 'next';
import { AreaPage } from '../area-page';

export const metadata: Metadata = {
  title: 'Agenda',
};

export default function Page() {
  return <AreaPage title="Agenda" />;
}
