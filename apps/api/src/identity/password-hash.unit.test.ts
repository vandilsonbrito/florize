import { describe, expect, it } from 'vitest';
import { hashPassword, NO_ACCOUNT_HASH, verifyPassword } from './password-hash.js';

const STANDARD_FORMAT = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;

// Written by another implementation of Argon2id, from the package @noble/hashes 2.
const PASSWORD = ' pão de mel ';
const STORED =
  '$argon2id$v=19$m=19456,t=2,p=1$Zmxvcml6ZS10ZXN0LXNhbA$CnG9ZLz9J5t+DBSH8l4ISXzeOOvbCFfLMANJDwGoeWQ';

describe('password hash', () => {
  it('AUTH-12 stores the password in the standard format, never the same text twice', async () => {
    const [first, second] = [await hashPassword(PASSWORD), await hashPassword(PASSWORD)];

    expect(first).toMatch(STANDARD_FORMAT);
    expect(second).toMatch(STANDARD_FORMAT);
    expect(first).not.toBe(second);
  });

  it('AUTH-12 accepts only the right password', async () => {
    const stored = await hashPassword('girassol-10');

    expect(await verifyPassword('girassol-10', stored)).toBe(true);
    expect(await verifyPassword('girassol-11', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('AUTH-12 reads what another implementation of Argon2id stored', async () => {
    expect(await verifyPassword(PASSWORD, STORED)).toBe(true);
  });

  it('AUTH-53 accepts a password of exactly 10 characters', async () => {
    const password = 'açucena-10';
    expect(password).toHaveLength(10);

    expect(await verifyPassword(password, await hashPassword(password))).toBe(true);
  });

  it.each([
    ['at the start', 'pão de mel '],
    ['at the end', ' pão de mel'],
    ['in the middle', ' pãode mel '],
  ])('AUTH-54 refuses the password without its space %s', async (_place, password) => {
    expect(await verifyPassword(password, STORED)).toBe(false);
  });

  it('AUTH-54 never cuts a long password', async () => {
    const long = 'a'.repeat(127);
    const stored = await hashPassword(`${long}b`);

    expect(await verifyPassword(`${long}b`, stored)).toBe(true);
    expect(await verifyPassword(`${long}c`, stored)).toBe(false);
  });

  it('AUTH-54 accepts an accented letter in either of its two forms', async () => {
    const [composed, decomposed] = [PASSWORD.normalize('NFC'), PASSWORD.normalize('NFD')];
    expect(composed).not.toBe(decomposed);

    expect(await verifyPassword(decomposed, await hashPassword(composed))).toBe(true);
    expect(await verifyPassword(composed, await hashPassword(decomposed))).toBe(true);
  });

  it.each([
    ['nothing', ''],
    ['the password itself', PASSWORD],
    ['another variant', STORED.replace('argon2id', 'argon2_d')],
    ['other parameters', STORED.replace('m=19456', 'm=19457')],
    ['a short salt', STORED.replace('Zmxvcml6', '')],
    ['a short hash', STORED.slice(0, -1)],
    ['no hash', STORED.slice(0, STORED.lastIndexOf('$') + 1)],
    ['something after the hash', `${STORED}\n`],
  ])('AUTH-12 fails when the stored text is malformed: %s', async (_case, stored) => {
    await expect(verifyPassword(PASSWORD, stored)).rejects.toThrow('Malformed password hash');
  });

  it('AUTH-16 has a hash for an unknown account that is checked like the others', async () => {
    expect(NO_ACCOUNT_HASH).toMatch(STANDARD_FORMAT);
    expect(await verifyPassword(PASSWORD, NO_ACCOUNT_HASH)).toBe(false);
  });
});
