'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loading } from '../../../../../../components/loading/loading';
import { forgetPurchase } from './forget-purchase';

interface Props {
  token: string;
  storeId: string;
  code: string;
}

/**
 * Takes an order that is past its confirmation to its page. From the browser, because this may be the
 * first time that it learns the order was paid, and only it can empty the cart.
 */
export function LeaveForTracking({ token, storeId, code }: Props) {
  const router = useRouter();
  useEffect(() => {
    forgetPurchase(storeId, code);
    router.replace(`/pedido/${token}`);
  }, [router, token, storeId, code]);

  return <Loading label="Abrindo seu pedido" />;
}
