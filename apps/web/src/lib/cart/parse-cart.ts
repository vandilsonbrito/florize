import { countArrangements, countCharacters, MAX_ARRANGEMENTS, MAX_MESSAGE } from './cart';
import type { CartItem } from './cart';

/** Goes up when the shape of what is saved changes. */
const VERSION = 1;

export const writeText = (items: CartItem[]) => JSON.stringify({ version: VERSION, items });

/** What is saved can be edited by anyone and by older pages: one bad field empties the cart. */
export function parseCart(text: string | null): CartItem[] {
  try {
    const saved: unknown = JSON.parse(text ?? 'null');
    if (!isObject(saved) || saved.version !== VERSION) return [];
    if (!Array.isArray(saved.items) || !saved.items.every(isItem)) return [];
    return countArrangements(saved.items) > MAX_ARRANGEMENTS ? [] : saved.items;
  } catch {
    return [];
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isName = (value: unknown) => typeof value === 'string' && value !== '';

const isWhole = (value: unknown, min: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min;

const isMessage = (value: unknown) =>
  typeof value === 'string' && countCharacters(value) <= MAX_MESSAGE;

function isItem(value: unknown): value is CartItem {
  if (!isObject(value)) return false;
  if (![value.id, value.productId, value.name].every(isName)) return false;
  if (!isWhole(value.quantity, 1) || !isWhole(value.seenPriceCents, 0)) return false;
  return isMessage(value.message);
}
