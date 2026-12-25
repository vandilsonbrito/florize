import { Alert } from '../../../components/alert/alert';
import { ExistingAccountForm } from './existing-account-form';
import { NewAccountForm } from './new-account-form';
import type { Invitation } from './read-invitation';

/** What the person can do, by the account that the invited e-mail has. */
export function InvitationAnswer({ token, status, email }: Invitation & { token: string }) {
  if (status === 'other_store') {
    return (
      <>
        <p>Convite para {email}.</p>
        <Alert
          tone="info"
          title="Este e-mail já participa de outra loja. Cada conta participa de uma só."
        />
      </>
    );
  }

  const Form = status === 'new_account' ? NewAccountForm : ExistingAccountForm;
  return (
    <>
      <p>
        Você entra como funcionária ou funcionário: vê os pedidos e a agenda, avança o preparo e
        marca produtos como indisponíveis.
      </p>
      <Form token={token} email={email} />
    </>
  );
}
