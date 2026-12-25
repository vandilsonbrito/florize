import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(argon2);

const SALT_BYTES = 16;
const HASH_BYTES = 32;
// The minimum that OWASP recommends for Argon2id.
const COST = { memory: 19_456, passes: 2, parallelism: 1 };

// The standard text of Argon2, which other libraries also read: parameters, salt and hash.
const PREFIX = `$argon2id$v=19$m=${COST.memory},t=${COST.passes},p=${COST.parallelism}$`;
const SALT_AND_HASH = /^(?<salt>[A-Za-z0-9+/]{22})\$(?<hash>[A-Za-z0-9+/]{43})$/;

/**
 * Checked when the e-mail has no account, so that the answer takes as long as for a wrong
 * password. It is made of random bytes: no password is known to match it.
 */
export const NO_ACCOUNT_HASH = format(randomBytes(SALT_BYTES), randomBytes(HASH_BYTES));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  return format(salt, await derive(password, salt));
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const { salt, hash } = parse(stored);
  return timingSafeEqual(hash, await derive(password, salt));
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return deriveKey('argon2id', {
    // Keyboards write the same accented letter in two forms.
    message: password.normalize('NFC'),
    nonce: salt,
    tagLength: HASH_BYTES,
    ...COST,
  });
}

function format(salt: Buffer, hash: Buffer): string {
  return `${PREFIX}${toBase64(salt)}$${toBase64(hash)}`;
}

function parse(stored: string): { salt: Buffer; hash: Buffer } {
  const parts = SALT_AND_HASH.exec(stored.slice(PREFIX.length))?.groups;
  if (!stored.startsWith(PREFIX) || !parts?.salt || !parts.hash) {
    throw new Error('Malformed password hash');
  }
  return { salt: Buffer.from(parts.salt, 'base64'), hash: Buffer.from(parts.hash, 'base64') };
}

/** The standard format has no padding. */
function toBase64(bytes: Buffer): string {
  return bytes.toString('base64').replaceAll('=', '');
}
