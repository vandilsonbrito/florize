/** A product without photos is never available. Without a request, it stays as it is. */
export function resolveAvailability(
  photoCount: number,
  requested: boolean | undefined,
  current: boolean,
): boolean {
  return photoCount > 0 && (requested ?? current);
}
