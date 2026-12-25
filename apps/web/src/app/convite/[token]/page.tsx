import { notFound } from 'next/navigation';
import { AccessPage } from '../../access-page';
import { InvitationAnswer } from './invitation-answer';
import { readInvitation } from './read-invitation';

export default async function Page({ params }: PageProps<'/convite/[token]'>) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404.
  const invitation = await readInvitation(token);
  if (!invitation) notFound();

  return (
    <AccessPage title={`${invitation.inviterName} convidou você para a ${invitation.storeName}`}>
      <InvitationAnswer token={token} {...invitation} />
    </AccessPage>
  );
}
