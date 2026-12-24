const MAX_PETALS = 12;

export function describeCapacity(
  occupied: number,
  total: number,
): { text: string; showPetals: boolean } {
  return { text: getText(occupied, total), showPetals: total <= MAX_PETALS };
}

function getText(occupied: number, total: number): string {
  if (occupied === 0) return 'Livre';
  if (occupied === total) return `Esgotado, ${total} de ${total}`;
  return `${occupied} de ${total} vagas ocupadas`;
}
