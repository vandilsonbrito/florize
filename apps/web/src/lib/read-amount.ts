// Digits, with or without a dot for each group of thousands, and the cents after a comma.
const AMOUNT = /^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/;
// "189.00" could be read in two ways.
const DOT_BEFORE_CENTS = /\.\d{1,2}$/;

const amount = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });

/** As in "1.890,00", which `readAmount` reads again. */
export function formatAmount(cents: number): string {
  return amount.format(cents / 100);
}

/** The typed amount in cents, or what to fix in the text. The limits are of who calls. */
export function readAmount(text: string, example: string): { cents: number } | { error: string } {
  if (DOT_BEFORE_CENTS.test(text)) return { error: `Use vírgula nos centavos. ${example}` };
  if (!AMOUNT.test(text)) return { error: `Use só números. ${example}` };
  const [reais = '', decimals = ''] = text.replaceAll('.', '').split(',');
  if (decimals.length > 2) {
    return { error: `Use no máximo duas casas depois da vírgula. ${example}` };
  }

  // Whole numbers: 1.15 times 100 is not 115.
  return { cents: Number(reais) * 100 + Number(decimals.padEnd(2, '0')) };
}
