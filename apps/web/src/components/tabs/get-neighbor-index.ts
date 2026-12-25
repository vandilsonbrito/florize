/** The tab that an arrow key goes to, around the ends. Any other key gives `null`. */
export function getNeighborIndex(index: number, count: number, key: string): number | null {
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index - 1 + count) % count;
  return null;
}
