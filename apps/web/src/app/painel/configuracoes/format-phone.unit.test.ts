import { describe, expect, it } from 'vitest';
import { formatPhone } from './format-phone';

describe('formatPhone', () => {
  it('CONF-08 formats the phone', () => {
    expect(formatPhone('41900000210')).toBe('(41) 90000-0210');
    expect(formatPhone('4130000210')).toBe('(41) 3000-0210');
  });

  it('CONF-02 leaves the field empty when the store has no phone', () => {
    expect(formatPhone(null)).toBe('');
  });
});
