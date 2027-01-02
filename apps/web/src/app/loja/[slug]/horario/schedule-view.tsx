'use client';

import { ShoppingBag } from 'lucide-react';
import { notFound } from 'next/navigation';
import { useState } from 'react';
import { CheckoutSteps } from '../../../../components/checkout-steps/checkout-steps';
import { countArrangements, subtotalCents, type CartItem } from '../../../../lib/cart/cart';
import { describeCart } from '../../../../lib/cart/cart-texts';
import { useCart } from '../../../../lib/cart/use-cart';
import { formatPrice } from '../../../../lib/format-price';
import { joinClasses } from '../../../../lib/join-classes';
import type { LostTime } from '../../../../lib/lost-time';
import type { Store } from '../read-store';
import { TwoColumns } from '../../../../components/two-columns/two-columns';
import { DayAndTime } from './day-and-time';
import { LostTimeAlert } from './lost-time-alert';
import { EmptyCartSummary, OrderSummary, type Chosen } from './order-summary';
import { ReceiveChoice } from './receive-choice';
import { ScheduleFailure } from './schedule-failure';
import { ScheduleSkeleton } from './schedule-skeleton';
import styles from './schedule.module.css';
import { useTimeChoice } from './use-time-choice';

interface Props {
  slug: string;
  store: Store;
  /** Set when the order was refused because of the time. */
  lost: LostTime | null;
}

export function ScheduleView({ slug, store, lost }: Props) {
  const { items } = useCart(store.id);

  // The cart is in the browser: nothing can be asked before it is read.
  if (!items) {
    return (
      <main className={styles.loading}>
        <ScheduleSkeleton />
      </main>
    );
  }
  return <Schedule slug={slug} store={store} lost={lost} items={items} />;
}

function Schedule({ slug, store, lost, items }: Props & { items: CartItem[] }) {
  const arrangements = countArrangements(items);
  // An empty cart sees the times of one arrangement.
  const quantity = arrangements || 1;
  const choice = useTimeChoice(slug, store, quantity, lost?.after ?? null);
  const { availability, days, selection } = choice;
  const isNotServed = useIsNotServed(choice);

  // The store was unpublished while the person was here: the page is gone, and nothing failed.
  if (choice.isGone) notFound();
  if (availability.hasFailed) {
    return <ScheduleFailure phone={store.phone} retry={availability.retry} />;
  }

  const subtotal = subtotalCents(
    items.map((item) => ({ quantity: item.quantity, priceCents: item.seenPriceCents })),
  );
  // Who lost a time only picks another one, unless the way to receive has to be fixed too.
  const isPickingAgain = Boolean(lost?.after) && arrangements > 0;

  const content = (
    <div className={joinClasses(styles.content, isPickingAgain && styles.again)}>
      <CheckoutSteps current={1} />
      {/* Drawn once with all of its text, so that it is read whole. */}
      {lost && (lost.reason === 'pagamento' || availability.data) && (
        <LostTimeAlert lost={lost} next={availability.data?.firstAvailable ?? null} />
      )}
      {isPickingAgain && (
        <p className={styles.cart}>
          <ShoppingBag aria-hidden />
          {describeCart(arrangements)}, {formatPrice(subtotal)}
        </p>
      )}
      {(!isPickingAgain || isNotServed) && (
        <ReceiveChoice
          store={store}
          method={choice.method}
          onMethod={choice.setMethod}
          cep={choice.cep}
          onCep={choice.setCep}
          delivery={choice.delivery}
        />
      )}
      {availability.data && days ? (
        <DayAndTime
          availability={availability.data}
          days={days}
          selection={selection}
          arrangements={arrangements}
          isPickingAgain={isPickingAgain}
          onSelect={choice.select}
          onChangeWeek={choice.changeWeek}
        />
      ) : (
        <ScheduleSkeleton />
      )}
    </div>
  );
  const summary =
    arrangements > 0 ? (
      <OrderSummary
        slug={slug}
        items={items}
        chosen={chosenTime(choice)}
        method={choice.method}
        feeCents={choice.feeCents}
        isPickingAgain={isPickingAgain}
      />
    ) : (
      days && <EmptyCartSummary slug={slug} />
    );

  return (
    <main className={styles.main}>
      <TwoColumns tinted content={content} summary={summary} />
    </main>
  );
}

function chosenTime({ days, selection, times }: ReturnType<typeof useTimeChoice>): Chosen | null {
  const day = days?.find((item) => item.date === selection?.date);
  const isOffered = day?.slots.some((item) => item.id === selection?.slotId);
  return isOffered && times ? { date: day!.date, ...times } : null;
}

/** Stays `true` once the delivery could not be confirmed, so that its fields do not leave. */
function useIsNotServed({ method, delivery }: ReturnType<typeof useTimeChoice>): boolean {
  const [isNotServed, setNotServed] = useState(false);
  const hasProblem = delivery.hasFailed || delivery.answer?.isServed === false;
  if (method === 'delivery' && hasProblem && !isNotServed) setNotServed(true);
  return isNotServed;
}
