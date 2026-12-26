const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** As in "R$ 189,00". */
export function formatPrice(cents: number): string {
  return reais.format(cents / 100);
}
