/** What the CEP suggests, as `GET /stores/{slug}/address` gives it. */
export interface Address {
  street: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}

/** A draft of the order: the api checks the fee, the time and the vacancies again. */
export interface TimeChoice {
  method: 'delivery' | 'pickup';
  cep: string;
  feeCents: number | null;
  address: Address | null;
  date: string | null;
  windowId: string | null;
  /** Of the chosen time, as "10:00". */
  startsAt: string | null;
  endsAt: string | null;
}

const keyOf = (storeId: string) => `florize:time-choice:${storeId}`;

const isTextOrNull = (value: unknown) => value === null || typeof value === 'string';

/** What is kept in the browser may be old or changed by hand. */
function isTimeChoice(value: unknown): value is TimeChoice {
  if (typeof value !== 'object' || value === null) return false;

  const { method, cep, feeCents, address, date, windowId, startsAt, endsAt } = value as TimeChoice;
  return (
    (method === 'delivery' || method === 'pickup') &&
    typeof cep === 'string' &&
    (feeCents === null || typeof feeCents === 'number') &&
    typeof address === 'object' &&
    isTextOrNull(date) &&
    isTextOrNull(windowId) &&
    isTextOrNull(startsAt) &&
    isTextOrNull(endsAt)
  );
}

/** `null` without a choice, and when the browser refuses its storage. */
export function readTimeChoice(storeId: string): TimeChoice | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(keyOf(storeId)) ?? 'null');
    return isTimeChoice(value) ? value : null;
  } catch {
    return null;
  }
}

/** Until the tab closes. A refusal only loses the convenience of finding the choice again. */
export function saveTimeChoice(storeId: string, choice: TimeChoice): void {
  try {
    sessionStorage.setItem(keyOf(storeId), JSON.stringify(choice));
  } catch {
    // Without storage, the screen goes on.
  }
}

export function forgetTimeChoice(storeId: string): void {
  try {
    sessionStorage.removeItem(keyOf(storeId));
  } catch {
    // Without storage, there is nothing to remove.
  }
}
