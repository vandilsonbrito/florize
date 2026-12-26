/** A new item pushes the others to the next page, which then brings some that are already shown. */
export function appendNew<T extends { id: string }>(shown: T[], next: T[]): T[] {
  const ids = new Set(shown.map((item) => item.id));
  return [...shown, ...next.filter((item) => !ids.has(item.id))];
}
