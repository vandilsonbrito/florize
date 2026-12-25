import { describe, expect, it } from 'vitest';
import config from '../next.config';

const isIgnored = (path: string) => {
  const rules = config.logging && config.logging.incomingRequests;
  if (typeof rules !== 'object') return false;
  return rules.ignore?.some((pattern) => pattern.test(path)) ?? false;
};

describe('the log of next dev', () => {
  it.each([
    '/convite/abc_123',
    '/recuperar-senha/abc_123',
    '/api/v1/invitation-links/abc_123/account',
    '/api/v1/password-reset-links/abc_123',
  ])('TEAM-70 does not write %s', (path) => {
    expect(isIgnored(path)).toBe(true);
  });

  it.each(['/entrar', '/recuperar-senha', '/api/v1/password-resets', '/painel/equipe'])(
    'TEAM-70 still writes %s',
    (path) => {
      expect(isIgnored(path)).toBe(false);
    },
  );
});
