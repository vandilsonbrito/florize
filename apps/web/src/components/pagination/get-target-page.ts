/** Keeps the page that someone asked for between the first and the last one. */
export function getTargetPage(target: number, pageCount: number): number {
  return Math.max(1, Math.min(target, pageCount));
}
