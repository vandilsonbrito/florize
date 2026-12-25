import { NotFoundMessage } from '../../not-found-message';
import { DashboardShell } from '../dashboard-shell';

export default function NotFound() {
  return (
    <DashboardShell>
      <NotFoundMessage />
    </DashboardShell>
  );
}
