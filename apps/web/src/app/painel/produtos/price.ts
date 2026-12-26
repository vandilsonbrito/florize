import { readAmount } from '../../../lib/read-amount';

export { formatAmount } from '../../../lib/read-amount';

const EXAMPLE = 'Exemplo: 189,00.';
const MAX_CENTS = 1_000_000;

/** The price in cents, or what to fix in the text. */
export function readPrice(text: string): { cents: number } | { error: string } {
  const typed = text.trim();
  if (!typed) return { error: `Informe o preço. ${EXAMPLE}` };
  const read = readAmount(typed, EXAMPLE);
  if ('error' in read) return read;
  if (read.cents < 1) return { error: 'O preço mínimo é R$ 0,01.' };
  if (read.cents > MAX_CENTS) return { error: 'O preço máximo é R$ 10.000,00.' };
  return read;
}
