import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { apiFetch } from './api-fetch';

const SESSION_COOKIE = '__Host-florize_session';

export type Role = 'owner' | 'staff';

export interface Store {
  name: string;
  slug: string;
  role: Role;
  ownerName: string;
  /** Without it, the public pages of the store answer 404. */
  isPublished: boolean;
  /** As "America/Sao_Paulo". */
  timezone: string;
}

/** Who has the session, and the store where this person works. */
export interface Access {
  user: { name: string };
  store: Store | null;
}

/** What a call of the server of the web to the api needs to be made in the name of the person. */
export async function getSessionHeaders(): Promise<{ Cookie: string } | undefined> {
  const session = (await cookies()).get(SESSION_COOKIE);
  return session && { Cookie: `${SESSION_COOKIE}=${session.value}` };
}

export async function hasSessionCookie(): Promise<boolean> {
  return (await cookies()).has(SESSION_COOKIE);
}

/**
 * Who is signed in, or `null`. Kept for the whole page, so the menu and the content share one
 * question to the api. An api that does not answer is an error, and not the end of the session.
 */
export const getAccess = cache(async (): Promise<Access | null> => {
  const headers = await getSessionHeaders();
  if (!headers) return null;

  const response = await apiFetch('/api/v1/me', { headers });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`GET /me answered ${response.status}`);
  return (await response.json()) as Access;
});

/**
 * Every page of the dashboard calls this before it shows anything. A layout would not do: it does
 * not run again when the person goes from one page to another.
 */
export async function requireStore(): Promise<Access & { store: Store }> {
  const access = await getAccess();
  if (!access) redirect((await cameFromDashboard()) ? '/entrar?sessao=encerrada' : '/entrar');

  const { user, store } = access;
  if (!store) redirect('/sem-loja');
  return { user, store };
}

/** Then the session ended with the page open, and the browser has already dropped the cookie. */
async function cameFromDashboard(): Promise<boolean> {
  const referer = (await headers()).get('referer') ?? '';
  return URL.parse(referer)?.pathname.startsWith('/painel') ?? false;
}
