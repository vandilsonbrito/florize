'use client';

import { notFound } from 'next/navigation';
import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import { countArrangements, subtotalCents, type CartItem } from '../../../../lib/cart/cart';
import { useCart } from '../../../../lib/cart/use-cart';
import type { Store } from '../read-store';
import { DayAndTime } from './day-and-time';
import { EmptyCartSummary, OrderSummary } from './order-summary';
import { ReceiveChoice } from './receive-choice';
import { ScheduleFailure } from './schedule-failure';
import { ScheduleSkeleton } from './schedule-skeleton';
import styles from './schedule.module.css';
import { useTimeChoice } from './use-time-choice';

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
  return <Schedule slug={slug} store={store} items={items} />;
}

function Schedule({ slug, store, items }: { slug: string; store: Store; items: CartItem[] }) {
  const arrangements = countArrangements(items);
  // An empty cart sees the times of one arrangement.
  const quantity = arrangements || 1;
  const choice = useTimeChoice(slug, store, quantity);
  const { availability, days, selection } = choice;

  // The store was unpublished while the person was here: the page is gone, and nothing failed.
  if (choice.isGone) notFound();
  if (availability.hasFailed) {
    return <ScheduleFailure phone={store.phone} retry={availability.retry} />;
  }

  const subtotal = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );
  const day = days?.find((item) => item.date === selection?.date);
  const slot = day?.slots.find((item) => item.id === selection?.slotId);

  return (
    <main className={styles.content}>
      <CheckoutSteps current={1} />
      <ReceiveChoice
        store={store}
        method={choice.method}
        onMethod={choice.setMethod}
        cep={choice.cep}
        onCep={choice.setCep}
        delivery={choice.delivery}
      />
      {availability.data && days ? (
        <DayAndTime
          availability={availability.data}
          days={days}
          selection={selection}
          arrangements={arrangements}
          onSelect={choice.select}
          onChangeWeek={choice.changeWeek}
        />
      ) : (
        <ScheduleSkeleton />
      )}
      {days && arrangements === 0 && <EmptyCartSummary slug={slug} />}
      {day && slot && arrangements > 0 && (
        <OrderSummary
          slug={slug}
          when={`${day.heading}, ${slot.label}`}
          method={choice.method}
          subtotalCents={subtotal}
          feeCents={choice.feeCents}
        />
      )}
    </main>
  );
}
