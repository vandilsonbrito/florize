import type { ProductSummary } from './products';

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** As in "R$ 189,00". */
export function formatPrice(cents: number): string {
  return reais.format(cents / 100);
}

/** As in "7 arranjos, 6 à venda". */
export function describeSummary({ total, onSale }: ProductSummary): string {
  return `${total === 1 ? '1 arranjo' : `${total} arranjos`}, ${onSale} à venda`;
}
