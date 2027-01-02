import { useEffect, useState } from 'react';
import { readTimeChoice, saveTimeChoice, type TimeChoice } from '../../../../lib/time-choice';
import type { PickerDay } from '../../../../components/time-slot-picker/availability';
import type { Store } from '../read-store';
import { pickSelection, type Selection } from './pick-selection';
import { toPickerDays, type AvailableDay } from './to-picker-days';
import { useAvailability, type Availability } from './use-availability';
import { useDelivery } from './use-delivery';

/**
 * What the person chose. It stays above the content that leaves when the times do not load, starts
 * with what was saved before and is saved at every change.
 */
export function useTimeChoice(slug: string, store: Store, quantity: number, after: string | null) {
  // Only read in the browser: nothing of this is drawn before the cart is.
  const [saved] = useState(() => readTimeChoice(store.id));
  const [wantedMethod, setMethod] = useState(saved?.method ?? 'delivery');
  const [cep, setCep] = useState(saved?.cep ?? '');
  // What was saved is the time that was lost, when there is one.
  const savedDate = after ? null : (saved?.date ?? null);
  // The week asked for, by one of its dates.
  const [date, setDate] = useState(savedDate);
  const [wanted, setWanted] = useState<Selection | null>(
    savedDate ? { date: savedDate, slotId: saved!.windowId } : null,
  );

  const method = offeredMethod(store, wantedMethod);
  const delivery = useDelivery(slug, cep);
  const availability = useAvailability(slug, quantity, date, after);
  const days: PickerDay[] | null = availability.data && toPickerDays(availability.data.days);
  const next = availability.data?.firstAvailable;
  const selection = days && select(days, quantity, wanted, after, next);
  const isDelivery = method === 'delivery';
  const feeCents = isDelivery && delivery.answer?.isServed ? delivery.answer.feeCents : null;

  // Without the days, what was wanted is kept as it is.
  const kept = days ? selection : wanted;
  // Without the days, only what was saved for the same time is known about it.
  const times = availability.data
    ? findTimes(availability.data.days, kept)
    : sameTime(readTimeChoice(store.id), kept);
  const choice: TimeChoice = {
    method,
    cep,
    feeCents,
    address: isDelivery ? delivery.address : null,
    date: kept?.date ?? null,
    windowId: kept?.slotId ?? null,
    startsAt: times?.startsAt ?? null,
    endsAt: times?.endsAt ?? null,
  };
  useEffect(() => saveTimeChoice(store.id, choice));

  return {
    isGone: availability.isGone || delivery.isGone,
    method,
    setMethod,
    cep,
    setCep,
    delivery,
    feeCents,
    availability,
    days,
    selection,
    /** The hours of the selection, once the days are known. */
    times: availability.data ? findTimes(availability.data.days, selection) : undefined,
    select: setWanted,
    changeWeek: setDate,
  };
}

/** After a lost time, the next one is marked until the person chooses, or none when there is none. */
function select(
  days: PickerDay[],
  quantity: number,
  wanted: Selection | null,
  after: string | null,
  next: Availability['firstAvailable'] | undefined,
): Selection | null {
  if (wanted || !after) return pickSelection(days, quantity, wanted);
  return next ? pickSelection(days, quantity, { date: next.date, slotId: next.windowId }) : null;
}

function findTimes(days: AvailableDay[], kept: Selection | null) {
  const day = days.find((item) => item.date === kept?.date);
  return day?.windows.find((item) => item.id === kept?.slotId);
}

function sameTime(saved: TimeChoice | null, kept: Selection | null) {
  return saved && saved.date === kept?.date && saved.windowId === kept.slotId ? saved : null;
}

/** A saved way to receive may not be offered any more. */
function offeredMethod(store: Store, wanted: TimeChoice['method']): TimeChoice['method'] {
  if (!store.isDeliveryOffered) return 'pickup';
  return store.pickupAddress === null ? 'delivery' : wanted;
}
