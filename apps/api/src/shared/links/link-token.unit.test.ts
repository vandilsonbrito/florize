import { describe, expect, it } from 'vitest';
import { createLinkToken, hashLinkToken } from './link-token.js';

const SECRET = 'test-only-fake-link-token-secret';
const ID = '0197a1b2-0000-7000-8000-000000000001';

describe('link token', () => {
  const token = createLinkToken(SECRET, 'invitation', ID);

  it('TEAM-06 gives the same token for the same secret, purpose and id', () => {
    expect(createLinkToken(SECRET, 'invitation', ID)).toBe(token);
  });

  it('TEAM-32 gives another token when the secret, the purpose or the id changes', () => {
    const others = [
      createLinkToken(`${SECRET}!`, 'invitation', ID),
      createLinkToken(SECRET, 'password_reset', ID),
      createLinkToken(SECRET, 'invitation', ID.replace(/1$/, '2')),
    ];

    expect(new Set([token, ...others]).size).toBe(4);
  });

  it('TEAM-61 has 43 characters that need no escape in an address', () => {
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  // Computed outside this code, so that a change of algorithm does not break the links already sent.
  it('TEAM-06 is the HMAC-SHA256 of the purpose and the id', () => {
    expect(token).toBe('yeg9npNv7X9DG3m4kmwHCvQuqTiFg7F-LgRG3msYTM0');
  });

  it('TEAM-23 is stored as its SHA-256, of 32 bytes', () => {
    const hash = hashLinkToken(token);

    expect(Buffer.from(hash).toString('hex')).toBe(
      'd725491ebd18d9e709d96a6dd1e0478bd9131407d32182864ece6cd94a524bcd',
    );
    expect(hash).toHaveLength(32);
  });
});
