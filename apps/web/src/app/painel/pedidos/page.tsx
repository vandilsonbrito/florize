import type { Metadata } from 'next';
import { DashboardShell } from '../dashboard-shell';

export const metadata: Metadata = {
  title: 'Pedidos',
};

export default function Page() {
  return (
    <DashboardShell>
      <h1>Pedidos</h1>
    </DashboardShell>
  );
}
