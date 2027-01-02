import { describe, expect, it } from 'vitest';
import { hideEmail } from './hide-email.js';

describe('the e-mail of the buyer for who has the link of an order', () => {
  it.each([
    ['rafael@exemplo.com', 'ra•••@exemplo.com'],
    ['rafael.nogueira+flores@exemplo.com.br', 'ra•••@exemplo.com.br'],
    // As many dots as in a long one, so that they do not tell how short it is.
    ['jo@exemplo.com', 'jo•••@exemplo.com'],
    ['j@exemplo.com', 'j•••@exemplo.com'],
  ])('ACOM-48 writes %s as %s', (email, hidden) => {
    expect(hideEmail(email)).toBe(hidden);
  });
});
