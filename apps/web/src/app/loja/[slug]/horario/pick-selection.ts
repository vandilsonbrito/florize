import {
  findFirstAvailableSlot,
  getDayState,
  getSlotState,
  type PickerDay,
} from '../../../../components/time-slot-picker/availability';

export interface Selection {
  date: string;
  slotId: string | null;
}

/**
 * What is marked among these days: what was wanted, while it still serves the cart, or else the
 * first possible day and time. `null` when no day serves.
 */
export function pickSelection(
  days: PickerDay[],
  quantity: number,
  wanted: Selection | null,
): Selection | null {
  const isOpen = (day: PickerDay) => getDayState(day, quantity).available;
  const day = days.find((item) => item.date === wanted?.date && isOpen(item)) ?? days.find(isOpen);
  if (!day) return null;

  const kept = day.slots.find(
    (slot) => slot.id === wanted?.slotId && getSlotState(slot, quantity).available,
  );
  return { date: day.date, slotId: kept?.id ?? findFirstAvailableSlot(day.slots, quantity) };
}
