import { useEffect, useRef, useState } from 'react';
import { sendToApi, type ApiFailure } from '../../../../lib/api-client';
import type { CartItem } from '../../../../lib/cart/cart';
import type { CustomerData } from '../../../../lib/customer-data';
import { getPurchaseKey } from '../../../../lib/purchase-key';
import type { ChosenTime } from './chosen-time';
import { toPurchase } from './to-purchase';

/** Sends the order once, and goes to the payment. */
export function usePurchase(slug: string, storeId: string, items: CartItem[], choice: ChosenTime) {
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
