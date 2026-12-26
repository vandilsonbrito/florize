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
