'use client';

import { useState } from 'react';
import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import { countArrangements } from '../../../../lib/cart/cart';
import { useCart } from '../../../../lib/cart/use-cart';
import { LoadError } from '../../load-error';
import { DayAndTime } from './day-and-time';
import { ScheduleSkeleton } from './schedule-skeleton';
import styles from './schedule.module.css';
import { useAvailability } from './use-availability';

export function ScheduleView({ slug, storeId }: { slug: string; storeId: string }) {
  const { items } = useCart(storeId);

  // The cart is in the browser: nothing can be asked before it is read.
  if (!items) {
    return (
      <main className={styles.content}>
        <ScheduleSkeleton />
      </main>
    );
  }
  return <Schedule slug={slug} arrangements={countArrangements(items)} />;
}

function Schedule({ slug, arrangements }: { slug: string; arrangements: number }) {
  const [date, setDate] = useState<string | null>(null);
  const availability = useAvailability(slug, arrangements || 1, date);

  if (availability.hasFailed) {
    return <LoadError title="Não foi possível carregar os horários" retry={availability.retry} />;
  }

  return (
    <main className={styles.content}>
      <CheckoutSteps current={1} />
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
