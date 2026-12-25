import { notFound } from 'next/navigation';
import { apiFetch } from '../../../lib/api-fetch';
import { isLinkToken } from '../../../lib/link-token';
import { AccessPage } from '../../access-page';
import { NewPasswordForm } from './new-password-form';

export default async function Page({ params }: PageProps<'/recuperar-senha/[token]'>) {
  const { token } = await params;
  // Before anything is sent, or the answer could no longer be 404.
  if (!(await isLinkValid(token))) notFound();

  return (
    <AccessPage title="Criar uma senha nova">
      <NewPasswordForm token={token} />
    </AccessPage>
  );
}

/** Only looks: the link is used when the person sends the form. */
async function isLinkValid(token: string): Promise<boolean> {
  if (!isLinkToken(token)) return false;

  const response = await apiFetch(`/api/v1/password-reset-links/${token}`);
  if (response.status === 404) return false;
  // Without the address, which has the token.
  if (!response.ok) throw new Error(`GET /password-reset-links answered ${response.status}`);
  return true;
}
