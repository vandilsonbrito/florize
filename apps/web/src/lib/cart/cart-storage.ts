import type { CartItem } from './cart';
import { parseCart, writeText } from './parse-cart';

/** By the id of the store: its address can change, and another store can take the old one. */
const keyOf = (storeId: string) => `florize:cart:${storeId}`;

/** What the browser refused to keep stays here until the page closes. */
const notKept = new Map<string, string>();
const lastRead = new Map<string, { text: string | null; items: CartItem[] }>();
const listeners = new Set<() => void>();
let kept: boolean | undefined;

function readText(key: string): string | null {
  const inPage = notKept.get(key);
  if (inPage !== undefined) return inPage;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(key: string, text: string): void {
  try {
    localStorage.setItem(key, text);
    notKept.delete(key);
  } catch {
    notKept.set(key, text);
    kept = false;
  }
}

/** The same list comes back while the saved text is the same, as React needs. */
export function readCart(storeId: string): CartItem[] {
  const key = keyOf(storeId);
  const text = readText(key);
  const last = lastRead.get(key);
  if (last && last.text === text) return last.items;

  const items = parseCart(text);
  lastRead.set(key, { text, items });
  return items;
}

function save(storeId: string, items: CartItem[]): void {
  writeKey(keyOf(storeId), writeText(items));
  listeners.forEach((listener) => listener());
}

/**
 * The change starts from what is saved now, which another tab may have written. It answers whether
 * it was made: a refused one gives back the same list.
 */
export function changeCart(storeId: string, change: (items: CartItem[]) => CartItem[]): boolean {
  const items = readCart(storeId);
  const changed = change(items);
  if (changed === items) return false;

  save(storeId, changed);
  return true;
}

export const clearCart = (storeId: string) => save(storeId, []);

function probe(): boolean {
  try {
    localStorage.setItem('florize:probe', '1');
    localStorage.removeItem('florize:probe');
    return true;
  } catch {
    return false;
  }
}

export function keepsData(): boolean {
  kept ??= probe();
  return kept;
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);
  // The browser fires `storage` only in the other tabs.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}
