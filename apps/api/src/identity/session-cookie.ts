import type { IncomingMessage, ServerResponse } from 'node:http';
import { SESSION_LIFETIME_MS } from './sessions.service.js';

// Because of the prefix, the browser refuses this cookie when another subdomain sends it.
const NAME = '__Host-florize_session';

export function readSessionCookie(request: IncomingMessage): string | undefined {
  const cookies = request.headers.cookie?.split('; ') ?? [];
  return cookies.find((cookie) => cookie.startsWith(`${NAME}=`))?.slice(NAME.length + 1);
}

export function writeSessionCookie(response: ServerResponse, token: string): void {
  setCookie(response, token, SESSION_LIFETIME_MS / 1_000);
}

export function clearSessionCookie(response: ServerResponse): void {
  setCookie(response, '', 0);
}

function setCookie(response: ServerResponse, value: string, maxAgeSeconds: number): void {
  response.setHeader(
    'Set-Cookie',
    `${NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`,
  );
}
