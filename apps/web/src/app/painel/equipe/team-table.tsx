import { KeyRound, User } from 'lucide-react';
import { Table } from '../../../components/table/table';
import type { Invitation, Member } from './team';
import styles from './team.module.css';

type TeamRow =
  ({ isInvitation: false } & Member) | ({ isInvitation: true; role: 'staff' } & Invitation);

export function TeamTable({
  members,
  invitations,
}: {
  members: Member[];
  invitations: Invitation[];
}) {
  const rows: TeamRow[] = [
    ...members.map((member) => ({ ...member, isInvitation: false as const })),
    ...invitations.map((invitation) => ({
      ...invitation,
      isInvitation: true as const,
      role: 'staff' as const,
    })),
  ];

  return (
    <Table
      label="Pessoas e convites"
      minWidth={720}
      rows={rows}
      // By e-mail, because sending an invitation again gives it another id.
      getRowKey={(row) => (row.isInvitation ? `invitation ${row.email}` : row.userId)}
      columns={[
        {
          id: 'name',
          header: 'Nome',
          render: (row) => (row.isInvitation ? 'Convite enviado' : row.name),
        },
        { id: 'email', header: 'E-mail', render: (row) => row.email },
        { id: 'role', header: 'Papel', render: (row) => <Role role={row.role} /> },
        {
          id: 'action',
          header: '',
          align: 'end',
          render: (row) =>
            !row.isInvitation && row.isCurrentUser && <span className={styles.you}>Você</span>,
        },
      ]}
    />
  );
}

function Role({ role }: { role: Member['role'] }) {
  const Icon = role === 'owner' ? KeyRound : User;
  return (
    <span className={styles.role}>
      <Icon />
      {role === 'owner' ? 'Dona ou dono' : 'Funcionária ou funcionário'}
    </span>
  );
}
