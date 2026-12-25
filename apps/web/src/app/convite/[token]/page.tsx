import { notFound } from 'next/navigation';
import { AccessPage } from '../../access-page';
import { NewAccountForm } from './new-account-form';
import { readInvitation } from './read-invitation';

export default async function Page({ params }: PageProps<'/convite/[token]'>) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404.
  const invitation = await readInvitation(token);
  if (!invitation) notFound();

  const { inviterName, storeName, email } = invitation;
  return (
    <AccessPage title={`${inviterName} convidou você para a ${storeName}`}>
      <p>
        Você entra como funcionária ou funcionário: vê os pedidos e a agenda, avança o preparo e
        marca produtos como indisponíveis.
      </p>
      <NewAccountForm token={token} email={email} />
    </AccessPage>
  );
}
