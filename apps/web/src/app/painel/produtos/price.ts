const EXAMPLE = 'Exemplo: 189,00.';
const MAX_CENTS = 1_000_000;

// Digits, with or without a dot for each group of thousands, and the cents after a comma.
const AMOUNT = /^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/;
// "189.00" could be read in two ways.
const DOT_BEFORE_CENTS = /\.\d{1,2}$/;

const amount = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });

/** As in "1.890,00", which `readPrice` reads again. */
export function formatAmount(cents: number): string {
  return amount.format(cents / 100);
}

/** The price in cents, or what to fix in the text. */
export function readPrice(text: string): { cents: number } | { error: string } {
  const typed = text.trim();
  if (!typed) return { error: `Informe o preço. ${EXAMPLE}` };
  if (DOT_BEFORE_CENTS.test(typed)) return { error: `Use vírgula nos centavos. ${EXAMPLE}` };
  if (!AMOUNT.test(typed)) return { error: `Use só números. ${EXAMPLE}` };
  const [reais = '', decimals = ''] = typed.replaceAll('.', '').split(',');
  if (decimals.length > 2) {
    return { error: `Use no máximo duas casas depois da vírgula. ${EXAMPLE}` };
  }

  // Whole numbers: 1.15 times 100 is not 115.
  const cents = Number(reais) * 100 + Number(decimals.padEnd(2, '0'));
  if (cents < 1) return { error: 'O preço mínimo é R$ 0,01.' };
  if (cents > MAX_CENTS) return { error: 'O preço máximo é R$ 10.000,00.' };
  return { cents };
}
