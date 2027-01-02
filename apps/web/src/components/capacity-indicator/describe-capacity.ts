const MAX_PETALS = 12;

export function describeCapacity(
  occupied: number,
  total: number,
  countsWhenFull = false,
): { text: string; showPetals: boolean } {
  const isSoldOut = occupied === total && !countsWhenFull;
  return { text: getText(occupied, total, isSoldOut), showPetals: total <= MAX_PETALS };
}

function getText(occupied: number, total: number, isSoldOut: boolean): string {
  if (occupied === 0) return 'Livre';
  if (isSoldOut) return `Esgotado, ${total} de ${total}`;
  return `${occupied} de ${total} vagas ocupadas`;
}
