import { describe, expect, it } from 'vitest';
import { describeError } from './describe-error.js';

class PaymentError extends Error {
  readonly code = 'P2002';
}

const FAKE_FRAME = '    at Rua das Flores (/casa/maria:12:30)';

describe('describeError', () => {
  it('FUND-46 keeps the type, the code and the stack lines, without the message', () => {
    const described = describeError(new PaymentError('maria@example.com'));

    expect(described).toEqual({
      type: 'PaymentError',
      code: 'P2002',
      stack: expect.stringContaining('describe-error.unit.test.ts'),
    });
    for (const line of String(described.stack).split('\n')) expect(line).toMatch(/^ {4}at /);
  });

  it('FUND-46 drops a message with several lines, even one that looks like a stack line', () => {
    const { stack } = describeError(new Error(`Maria\n+55 11 99999-0000\n${FAKE_FRAME}\nend`));

    expect(stack).toContain('describe-error.unit.test.ts');
    expect(stack).not.toMatch(/Maria|99999|Rua|end$/);
  });

  it('FUND-46 drops the first message when the error got another one later', () => {
    const error = new Error('Maria\n+55 11 99999-0000\n    at Rua das Flores, 10');
    error.message = 'changed';

    const { stack } = describeError(error);

    expect(stack).toContain('describe-error.unit.test.ts');
    expect(stack).not.toMatch(/Maria|99999|Rua|changed/);
  });

  it('FUND-46 drops the causes, the grouped errors and any other property', () => {
    const cause = new Error('maria@example.com');
    const error = Object.assign(new AggregateError([cause], 'Maria', { cause }), {
      detail: 'Key (email)=(maria@example.com) already exists.',
    });

    const described = describeError(error);

    expect(Object.keys(described)).toEqual(['type', 'stack']);
    expect(JSON.stringify(described)).not.toMatch(/maria/i);
  });

  it('FUND-46 drops a code that is a sentence', () => {
    const error = Object.assign(new Error('x'), { code: 'maria@example.com is taken' });

    expect(describeError(error)).not.toHaveProperty('code');
  });

  it('keeps the lines of a stack that have no file', async () => {
    const error = new Error('x');
    error.stack = 'Error: x\n    at Array.map (<anonymous>)\n    at async Promise.all (index 0)';

    expect(describeError(error).stack).toBe(
      '    at Array.map (<anonymous>)\n    at async Promise.all (index 0)',
    );
  });

  it.each([
    ['string', 'maria@example.com'],
    ['object', { email: 'maria@example.com' }],
    ['object', null],
    ['undefined', undefined],
  ])('FUND-46 keeps only the type of a thrown %s', (type, thrown) => {
    expect(describeError(thrown)).toEqual({ type });
  });
});
