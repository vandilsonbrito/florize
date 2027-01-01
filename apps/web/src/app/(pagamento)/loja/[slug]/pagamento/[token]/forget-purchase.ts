import { clearCart } from '../../../../../../lib/cart/cart-storage';
import { forgetCustomerData } from '../../../../../../lib/customer-data';
import { forgetPurchaseKey } from '../../../../../../lib/purchase-key';
import { forgetTimeChoice } from '../../../../../../lib/time-choice';

const keyOf = (storeId: string, code: string) => `florize:confirmed:${storeId}:${code}`;

/** Only once for each order, so that a cart made afterwards stays when the page is opened again. */
export function forgetPurchase(storeId: string, code: string): void {
  try {
    if (localStorage.getItem(keyOf(storeId, code))) return;
    localStorage.setItem(keyOf(storeId, code), '1');
  } catch {
    // Without storage the cart is not kept either, so emptying it again loses nothing.
  }
  clearCart(storeId);
  forgetCustomerData(storeId);
  forgetTimeChoice(storeId);
  // It holds what was typed, and would give back this order to the same purchase.
  forgetPurchaseKey(storeId);
}
