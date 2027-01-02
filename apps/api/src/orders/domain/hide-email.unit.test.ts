import { describe, expect, it } from 'vitest';
import { hideEmail } from './hide-email.js';

describe('the e-mail of the buyer for who has the link of an order', () => {
  it.each([
    ['rafael@exemplo.com', 'ra•••@exemplo.com'],
    ['rafael.nogueira+flores@exemplo.com.br', 'ra•••@exemplo.com.br'],
    // At least one letter is hidden, and the dots do not tell how many.
    ['ana@exemplo.com', 'an•••@exemplo.com'],
    ['jo@exemplo.com', 'j•••@exemplo.com'],
    ['j@exemplo.com', '•••@exemplo.com'],
  ])('ACOM-48 writes %s as %s', (email, hidden) => {
    expect(hideEmail(email)).toBe(hidden);
  });
});
