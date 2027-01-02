'use client';

import type { ReactNode } from 'react';
import { OrderFrame } from '../../../../../../components/store-frame/order-frame';
import type { Store } from '../../../../../loja/[slug]/read-store';
import { PaymentExpired } from './payment-expired';
import { PaymentWaiting } from './payment-waiting';
import { usePayment, type Payment } from './use-payment';

interface Props {
  token: string;
  first: Payment;
  brand: Pick<Store, 'name' | 'logoUrl' | 'brandColor'>;
  summary: ReactNode;
}

export function PaymentView({ token, first, brand, summary }: Props) {
  const { payment, hasFailed, ask, receive } = usePayment(token, first);
  // Only the server says that it expired, never the clock of the browser.
  const isExpired = payment.status === 'expired';
  const back = `/loja/${payment.store.slug}/${isExpired ? 'horario' : 'dados'}`;

  return (
    <OrderFrame store={brand} back={{ href: back, label: 'Voltar', title: 'Pagamento' }}>
      {isExpired ? (
        <PaymentExpired payment={payment} />
      ) : (
        <PaymentWaiting
          token={token}
          payment={payment}
          hasFailed={hasFailed}
          ask={ask}
          onConfirmed={receive}
          summary={summary}
        />
      )}
    </OrderFrame>
  );
}
