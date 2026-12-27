interface SavedKey {
  key: string;
  /** What was sent with the key, as JSON. */
  content: string;
}

const storageKeyOf = (storeId: string) => `florize:purchase-key:${storeId}`;

/** What the browser refused to keep stays here until the page closes. */
const notKept = new Map<string, SavedKey>();

function isSavedKey(value: unknown): value is SavedKey {
  if (typeof value !== 'object' || value === null) return false;
  const { key, content } = value as SavedKey;
  return typeof key === 'string' && typeof content === 'string';
}

function read(storeId: string): SavedKey | null {
  const inPage = notKept.get(storeId);
  if (inPage) return inPage;
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKeyOf(storeId)) ?? 'null');
    return isSavedKey(value) ? value : null;
  } catch {
    return null;
  }
}

function write(storeId: string, saved: SavedKey): void {
  try {
    sessionStorage.setItem(storageKeyOf(storeId), JSON.stringify(saved));
    notKept.delete(storeId);
  } catch {
    notKept.set(storeId, saved);
  }
}

/** A UUID v4, as the api requires. `randomUUID` only exists on HTTPS. */
function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}

/**
 * The same content repeats its key, so that a retry does not make a second order. Any change makes
 * another key.
 */
export function getPurchaseKey(storeId: string, purchase: object): string {
  const content = JSON.stringify(purchase);
  const saved = read(storeId);
  if (saved?.content === content) return saved.key;

  const key = newKey();
  write(storeId, { key, content });
  return key;
}

/** For an order that expired: its key is refused from then on. */
export function forgetPurchaseKey(storeId: string): void {
  notKept.delete(storeId);
  try {
    sessionStorage.removeItem(storageKeyOf(storeId));
  } catch {
    // Without storage, there is nothing else to remove.
  }
}
