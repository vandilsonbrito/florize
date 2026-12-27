import type { TimeChoice } from '../../../../lib/time-choice';
import type { Store } from '../read-store';

/** A choice with everything that the order needs. */
export type ChosenTime = TimeChoice & {
  date: string;
  windowId: string;
  startsAt: string;
  endsAt: string;
};

export function isComplete(choice: TimeChoice | null, store: Store): choice is ChosenTime {
  if (!choice?.date || !choice.windowId || !choice.startsAt || !choice.endsAt) return false;
  // The store may have stopped offering the way to receive that was chosen.
  if (choice.method === 'pickup') return store.pickupAddress !== null;
  return store.isDeliveryOffered && choice.feeCents !== null;
}
