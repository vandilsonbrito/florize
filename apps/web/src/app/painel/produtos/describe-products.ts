import type { ProductSummary } from './products';

/** As in "7 arranjos, 6 à venda". */
export function describeSummary({ total, onSale }: ProductSummary): string {
  return `${total === 1 ? '1 arranjo' : `${total} arranjos`}, ${onSale} à venda`;
}

export function describeFound(found: number, search: string): string {
  if (found === 0) return `Nada encontrado para “${search}”.`;
  return found === 1 ? '1 arranjo encontrado' : `${found} arranjos encontrados`;
}
