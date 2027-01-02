/** What was typed in the step of the data, as it was typed. */
export interface CustomerData {
  buyer: { name: string; email: string; phone: string };
  isGift: boolean;
  recipient: { name: string; phone: string };
  address: {
    /** The CEP that the street, neighborhood and city were typed for. */
    cep: string;
    street: string;
    neighborhood: string;
    city: string;
    number: string;
    complement: string;
  };
}

const keyOf = (storeId: string) => `florize:customer:${storeId}`;

function areTexts(value: unknown, names: string[]): boolean {
  if (typeof value !== 'object' || value === null) return false;
  return names.every((name) => typeof (value as Record<string, unknown>)[name] === 'string');
}

/** What is kept in the browser may be old or changed by hand. */
function isCustomerData(value: unknown): value is CustomerData {
  if (typeof value !== 'object' || value === null) return false;

  const { buyer, isGift, recipient, address } = value as CustomerData;
  return (
    typeof isGift === 'boolean' &&
    areTexts(buyer, ['name', 'email', 'phone']) &&
    areTexts(recipient, ['name', 'phone']) &&
    areTexts(address, ['cep', 'street', 'neighborhood', 'city', 'number', 'complement'])
  );
}

/** `null` without data, and when the browser refuses its storage. */
export function readCustomerData(storeId: string): CustomerData | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(keyOf(storeId)) ?? 'null');
    return isCustomerData(value) ? value : null;
  } catch {
    return null;
  }
}

/** Personal data: only until the tab closes, never in `localStorage`. */
export function saveCustomerData(storeId: string, data: CustomerData): void {
  try {
    sessionStorage.setItem(keyOf(storeId), JSON.stringify(data));
  } catch {
    // Without storage, the screen goes on.
  }
}

export function forgetCustomerData(storeId: string): void {
  try {
    sessionStorage.removeItem(keyOf(storeId));
  } catch {
    // Without storage, there is nothing to remove.
  }
}
