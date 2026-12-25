import { apiFetch } from '../../../lib/api-fetch';

export interface Invitation {
  status: 'new_account' | 'existing_account' | 'other_store';
  /** Only the first name. */
  inviterName: string;
  storeName: string;
  email: string;
}

// What a token is made of. Anything else could change the path of the question to the api.
const TOKEN = /^[\w-]+$/;

/** What the link opens, or `null` when it does not work, whatever the reason is. */
export async function readInvitation(token: string): Promise<Invitation | null> {
  if (!TOKEN.test(token)) return null;

  const response = await apiFetch(`/api/v1/invitation-links/${token}`);
  if (response.status === 404) return null;
  // Without the address, which has the token.
  if (!response.ok) throw new Error(`GET /invitation-links answered ${response.status}`);
  return (await response.json()) as Invitation;
}
