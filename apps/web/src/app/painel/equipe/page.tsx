import type { Metadata } from 'next';
import { Suspense } from 'react';
import { requireStore } from '../../../lib/access';
import { AreaPage } from '../area-page';
import { DashboardShell } from '../dashboard-shell';
import { InviteSection } from './invite-form';
import { readWholeList } from './read-whole-list';
import { RoleCards } from './role-cards';
import type { Invitation, Member } from './team';
import { RefusalNotice, TeamNotices } from './team-notices';
import { TeamSkeleton } from './team-skeleton';
import { TeamTable } from './team-table';
import styles from './team.module.css';

export const metadata: Metadata = {
  title: 'Equipe',
};

export default async function Page() {
  const { store } = await requireStore();
  // Before any question about the team, which only the owner may ask.
  if (store.role !== 'owner') return <AreaPage title="Equipe" ownerOnly="a equipe" />;

  return (
    <DashboardShell>
      <Suspense fallback={<TeamSkeleton />}>
        <Team />
      </Suspense>
    </DashboardShell>
  );
}

async function Team() {
  const [members, invitations] = await Promise.all([
    readWholeList<Member>('/api/v1/team/members'),
    readWholeList<Invitation>('/api/v1/team/invitations'),
  ]);

  return (
    <div className={styles.page}>
      <TeamNotices>
        <InviteSection subtitle={describeTeam(members.totalItems, invitations.totalItems)} />
        <RefusalNotice />
        <TeamTable members={members.items} invitations={invitations.items} />
      </TeamNotices>
      <RoleCards />
    </div>
  );
}

/** As in "3 pessoas, 1 convite aberto". */
function describeTeam(members: number, invitations: number): string {
  const people = members === 1 ? '1 pessoa' : `${members} pessoas`;
  if (invitations === 0) return people;
  return `${people}, ${invitations === 1 ? '1 convite aberto' : `${invitations} convites abertos`}`;
}
