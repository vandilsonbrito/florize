import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { sendToApi, type ApiFailure } from '../../../../lib/api-client';
import type { CartItem } from '../../../../lib/cart/cart';
import { useCart } from '../../../../lib/cart/use-cart';
import type { CustomerData } from '../../../../lib/customer-data';
import { lostTimeAddress } from '../../../../lib/lost-time';
import { forgetPurchaseKey, getPurchaseKey } from '../../../../lib/purchase-key';
import type { PriceChanges } from './changed-values';
import type { ChosenTime } from './chosen-time';
import { toPurchase } from './to-purchase';

/** Sends the order once, and goes to the payment. */
export function usePurchase(
  slug: string,
  storeId: string,
  items: CartItem[],
  choice: ChosenTime,
  onFeeChange: (feeCents: number) => void,
) {
  const { accept } = useCart(storeId);
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  // The fields refused by the api that were not changed since.
  const [fields, setFields] = useState<ApiFailure['fields']>([]);
  // Two taps may come before the page is drawn again.
  const isBusy = useRef(false);

  function finish() {
    isBusy.current = false;
    setIsSending(false);
  }

  // Coming back from the payment, the browser may show the page as it was left.
  useEffect(() => {
    const comeBack = (event: PageTransitionEvent) => event.persisted && finish();
    window.addEventListener('pageshow', comeBack);
    return () => window.removeEventListener('pageshow', comeBack);
  }, []);

  /** What the customer is shown becomes what was seen, to be sent on another tap. */
  function keepSeen({ priceChanges, feeChange }: PriceChanges) {
    accept(new Map(priceChanges.map((item) => [item.productId, item.priceCents])));
    if (feeChange) onFeeChange(feeChange.feeCents);
  }

  async function pay(data: CustomerData) {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSending(true);
    setFailure(null);
    setFields([]);

    const purchase = toPurchase(data, items, choice);
    const refusal = await sendToApi(
      'POST',
      `/api/v1/stores/${slug}/orders`,
      purchase,
      (body) => window.location.assign((body as { paymentUrl: string }).paymentUrl),
      { 'Idempotency-Key': getPurchaseKey(storeId, purchase) },
    );
    // Without a refusal, the button stays busy while the payment opens.
    if (!refusal) return;
    // Its key is refused from now on.
    if (refusal.code === 'ORDER_EXPIRED') forgetPurchaseKey(storeId);
    const otherTime = lostTimeAddress(slug, refusal.code, choice);
    if (otherTime) return router.push(otherTime);
    if (refusal.code === 'PRICES_CHANGED') {
      keepSeen(refusal.details as unknown as PriceChanges);
    }
    setFailure(refusal);
    setFields(refusal.fields);
    finish();
  }

  return {
    pay,
    isSending,
    failure,
    getFieldCode: (path: string) => fields.find((field) => field.path === path)?.code,
    forgetField: (prefix: string) =>
      setFields((current) => current.filter(({ path }) => !path.startsWith(prefix))),
  };
}

export type Purchase = ReturnType<typeof usePurchase>;
