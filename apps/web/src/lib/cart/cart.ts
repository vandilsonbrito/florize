export const MAX_ARRANGEMENTS = 20;
export const MAX_MESSAGE = 200;

export interface CartItem {
  /** Names the line, so that it can be edited without the message going into the address. */
  id: string;
  productId: string;
  name: string;
  quantity: number;
  /** Empty when there is no card. */
  message: string;
  /** The price the customer saw. */
  seenPriceCents: number;
}

export const countArrangements = (items: { quantity: number }[]) =>
  items.reduce((total, item) => total + item.quantity, 0);

/** As in "1 arranjo" and "2 arranjos". */
export const describeArrangements = (count: number): string =>
  count === 1 ? '1 arranjo' : `${count} arranjos`;

/** As the api does: an emoji is one, and not the two of `length`. */
export const countCharacters = (text: string) => [...text].length;

export const cutMessage = (text: string) => [...text].slice(0, MAX_MESSAGE).join('');

const tidy = (item: CartItem): CartItem => ({
  ...item,
  message: cutMessage(item.message.trim()),
});

/** A cart has one line for each arrangement and message. */
const sameGift = (one: CartItem, other: CartItem) =>
  one.productId === other.productId && one.message === other.message;

/** Every change gives back the same list when it is refused. */
export function addItem(items: CartItem[], added: CartItem): CartItem[] {
  if (countArrangements(items) + added.quantity > MAX_ARRANGEMENTS) return items;

  const item = tidy(added);
  const line = items.find((other) => sameGift(other, item));
  if (!line) return [...items, item];

  const summed = { ...item, id: line.id, quantity: line.quantity + item.quantity };
  return items.map((other) => (other === line ? summed : other));
}

export function updateItem(items: CartItem[], edited: CartItem): CartItem[] {
  const line = items.find((other) => other.id === edited.id);
  if (!line) return addItem(items, edited);

  const total = countArrangements(items) - line.quantity + edited.quantity;
  if (total > MAX_ARRANGEMENTS) return items;

  const item = tidy(edited);
  const twin = items.find((other) => other !== line && sameGift(other, item));
  const changed = { ...item, quantity: item.quantity + (twin?.quantity ?? 0) };
  return items.flatMap((other) => {
    if (other === twin) return [];
    return [other === line ? changed : other];
  });
}

export function changeQuantity(items: CartItem[], id: string, quantity: number): CartItem[] {
  const line = items.find((item) => item.id === id);
  if (!line || quantity < 1) return items;
  if (countArrangements(items) - line.quantity + quantity > MAX_ARRANGEMENTS) return items;

  return items.map((item) => (item === line ? { ...line, quantity } : item));
}

export const removeItem = (items: CartItem[], id: string) => items.filter((item) => item.id !== id);

/** The current price of each arrangement becomes the one the customer saw. */
export const acceptPrices = (items: CartItem[], prices: Map<string, number>) =>
  items.map((item) => ({
    ...item,
    seenPriceCents: prices.get(item.productId) ?? item.seenPriceCents,
  }));

export const subtotalCents = (lines: { quantity: number; priceCents: number }[]) =>
  lines.reduce((total, line) => total + line.quantity * line.priceCents, 0);
