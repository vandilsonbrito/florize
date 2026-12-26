'use client';

import { useState } from 'react';
import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import { countArrangements } from '../../../../lib/cart/cart';
import { useCart } from '../../../../lib/cart/use-cart';
import { LoadError } from '../../load-error';
import type { Store } from '../read-store';
import { DayAndTime } from './day-and-time';
import { ReceiveChoice, type Method } from './receive-choice';
import { ScheduleSkeleton } from './schedule-skeleton';
import styles from './schedule.module.css';
import { useAvailability } from './use-availability';
import { useDelivery } from './use-delivery';

export function ScheduleView({ slug, store }: { slug: string; store: Store }) {
  const { items } = useCart(store.id);

  // The cart is in the browser: nothing can be asked before it is read.
  if (!items) {
    return (
      <main className={styles.content}>
        <ScheduleSkeleton />
      </main>
    );
  }
  return <Schedule slug={slug} store={store} arrangements={countArrangements(items)} />;
}

function Schedule({
  slug,
  store,
  arrangements,
}: {
  slug: string;
  store: Store;
  arrangements: number;
}) {
  // What the person chose stays here, above the content that leaves when the times do not load.
  const [method, setMethod] = useState<Method>(store.isDeliveryOffered ? 'delivery' : 'pickup');
  const [cep, setCep] = useState('');
  const delivery = useDelivery(slug, cep);
  const [date, setDate] = useState<string | null>(null);
  const availability = useAvailability(slug, arrangements || 1, date);

  if (availability.hasFailed) {
    return <LoadError title="Não foi possível carregar os horários" retry={availability.retry} />;
  }

  return (
    <main className={styles.content}>
      <CheckoutSteps current={1} />
      <ReceiveChoice
        store={store}
        method={method}
        onMethod={setMethod}
        cep={cep}
        onCep={setCep}
        delivery={delivery}
      />
      {availability.data ? (
        <DayAndTime
          availability={availability.data}
          arrangements={arrangements}
          onChangeWeek={setDate}
        />
      ) : (
        <ScheduleSkeleton />
      )}
    </main>
  );
}
