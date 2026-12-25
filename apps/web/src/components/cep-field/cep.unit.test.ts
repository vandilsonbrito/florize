import { describe, expect, it } from 'vitest';
import { applyCepInput, formatCep } from './cep';

describe('formatCep', () => {
  it.each([
    ['', ''],
    ['80420', '80420'],
    ['804200', '80420-0'],
    ['80420000', '80420-000'],
  ])('DSYS-99 formats "%s" as "%s"', (digits, expected) => {
    expect(formatCep(digits)).toBe(expected);
  });
});

describe('applyCepInput', () => {
  /** `|` is the cursor, in what the browser gives and in what the person sees next. */
  function type(previous: string, raw: string) {
    const next = applyCepInput(previous, raw.replace('|', ''), raw.indexOf('|'));
    const cep = formatCep(next.digits);
    const shown = `${cep.slice(0, next.caret)}|${cep.slice(next.caret)}`;
    return { shown, isNewComplete: next.isNewComplete };
  }

  it.each([
    ['ignores letters and spaces', '80', '80 a|', '80|'],
    ['adds the hyphen before the 6th number', '80420', '804201|', '80420-1|'],
    ['cuts what was pasted at 8 numbers', '', '804200009|', '80420-000|'],
    ['ignores the 9th number', '80420000', '80420-0009|', '80420-000|'],
    ['ignores the 9th number in the middle', '80420000', '89|0420-000', '8|0420-000'],
    ['takes another CEP pasted with more numbers', '80420000', '01310-100, casa 45|', '01310-100|'],
    ['cuts a paste over some numbers', '80420000', '80420-12345|', '80420-123|'],
    ['ignores more numbers pasted in the middle', '80420000', '899|0420-000', '8|0420-000'],
    ['deletes the number before the hyphen', '80420123', '80420|123', '8042|1-23'],
    ['deletes in the middle', '80420123', '8|420-123', '8|4201-23'],
    ['adds in the middle', '8420123', '80|4201-23', '80|420-123'],
    ['deletes everything', '80420000', '|', '|'],
  ])('DSYS-99 %s', (_, previous, raw, expected) => {
    expect(type(previous, raw).shown).toBe(expected);
  });

  it.each([
    ['asks for the lookup of a CEP that was pasted', '', '80420-000|', true],
    ['asks again after 8, 7 and 8 numbers', '8042000', '80420-000|', true],
    ['asks again when one number changes', '80420000', '80421|-000', true],
    ['asks for the lookup of another CEP, with more numbers', '80420000', '01310-100, 45|', true],
    ['does not ask with 7 numbers', '804200', '80420-00|', false],
    ['does not ask again at the 9th number', '80420000', '80420-0009|', false],
    ['does not ask again when the same CEP is pasted', '80420000', '80420000|', false],
  ])('DSYS-100 %s', (_, previous, raw, expected) => {
    expect(type(previous, raw).isNewComplete).toBe(expected);
  });
});
