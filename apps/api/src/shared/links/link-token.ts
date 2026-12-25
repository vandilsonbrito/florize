import { createHash, createHmac } from 'node:crypto';

export type LinkPurpose = 'invitation' | 'password_reset';

/**
 * The secret part of a link sent by e-mail. It is computed again when the e-mail is sent, so it is
 * never stored. The purpose keeps the token of an invitation from changing a password.
 */
export function createLinkToken(secret: string, purpose: LinkPurpose, id: string): string {
  return createHmac('sha256', secret).update(`${purpose}:${id}`).digest('base64url');
}

/** What the database keeps to find the record of a token. */
export function hashLinkToken(token: string): Uint8Array<ArrayBuffer> {
  return createHash('sha256').update(token).digest();
}
