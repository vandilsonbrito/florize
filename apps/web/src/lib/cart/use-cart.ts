import { useSyncExternalStore } from 'react';
import {
  acceptPrices,
  addItem,
  changeQuantity,
  removeItem,
  updateItem,
  type CartItem,
} from './cart';
import { changeCart, keepsData, readCart, subscribeCart } from './cart-storage';

/** Not `randomUUID`, which only exists on HTTPS: the id only tells the lines of one cart apart. */
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * `items` is undefined until the browser is read, so that the page never shows an empty cart to who
 * has one. Each action answers whether the change was made.
 */
export function useCart(storeId: string) {
  const items = useSyncExternalStore<CartItem[] | undefined>(
    subscribeCart,
    () => readCart(storeId),
    () => undefined,
  );
  const isKept = useSyncExternalStore(subscribeCart, keepsData, () => true);
  const change = (next: (saved: CartItem[]) => CartItem[]) => changeCart(storeId, next);

  return {
    items,
    isKept,
    add: (item: Omit<CartItem, 'id'>) =>
      change((saved) => addItem(saved, { ...item, id: newId() })),
    update: (item: CartItem) => change((saved) => updateItem(saved, item)),
    setQuantity: (id: string, quantity: number) =>
      change((saved) => changeQuantity(saved, id, quantity)),
    remove: (id: string) => change((saved) => removeItem(saved, id)),
    accept: (prices: Map<string, number>) => change((saved) => acceptPrices(saved, prices)),
  };
}
