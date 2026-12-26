import { formatPrice } from '../format-price';
import { countCharacters, MAX_ARRANGEMENTS, MAX_MESSAGE } from './cart';

export const LIMIT_TEXT = `Cada pedido leva até ${MAX_ARRANGEMENTS} arranjos.`;

export const describeCart = (count: number) =>
  count === 1 ? '1 arranjo no carrinho' : `${count} arranjos no carrinho`;

/** With one arrangement there is nothing to prepare together. */
export function describeSlots(count: number): string | undefined {
  if (count < 2) return undefined;

  const all = count === 2 ? 'dois' : count;
  return `Vamos preparar os ${all} juntos, então mostramos só horários com pelo menos ${count} vagas.`;
}

export function describeRemaining(message: string): string {
  const left = MAX_MESSAGE - countCharacters(message);
  return `${left === 1 ? 'Resta' : 'Restam'} ${left} de ${MAX_MESSAGE} caracteres`;
}

export const describePriceChange = (seenCents: number, currentCents: number) =>
  `O preço mudou: era ${formatPrice(seenCents)} e agora é ${formatPrice(currentCents)}.`;

/** What keeps the customer from going on, if something does. */
export function describeBlocked(goneLines: number): string | undefined {
  if (goneLines === 0) return undefined;
  if (goneLines === 1) return 'Remova o arranjo indisponível para continuar.';
  return 'Remova os arranjos indisponíveis para continuar.';
}
