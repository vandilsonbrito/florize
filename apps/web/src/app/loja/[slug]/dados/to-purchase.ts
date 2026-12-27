import type { CartItem } from '../../../../lib/cart/cart';
import type { CustomerData } from '../../../../lib/customer-data';
import type { ChosenTime } from './chosen-time';
import { onlyDigits } from './validate-customer';

const orNull = (text: string) => text.trim() || null;

/**
 * The body of the order. Every key goes, with `null` when empty, and always in the same order: the
 * key of the purchase compares the text of it.
 */
export function toPurchase(data: CustomerData, items: CartItem[], choice: ChosenTime) {
  const isDelivery = choice.method === 'delivery';
  const { buyer, isGift, recipient } = data;

  return {
    items: items.map(({ productId, quantity, message, seenPriceCents }) => ({
      productId,
      quantity,
      message: orNull(message),
      seenPriceCents,
    })),
    slot: { windowId: choice.windowId, date: choice.date },
    fulfillment: choice.method,
    seenFeeCents: isDelivery ? choice.feeCents : 0,
    buyer: {
      name: buyer.name.trim(),
      email: buyer.email.trim(),
      phone: onlyDigits(buyer.phone),
    },
    // `null` says that who buys is who receives.
    recipient: isGift
      ? { name: recipient.name.trim(), phone: onlyDigits(recipient.phone) || null }
      : null,
    address: isDelivery ? toAddress(data.address) : null,
  };
}

function toAddress({
  cep,
  street,
  number,
  complement,
  neighborhood,
  city,
}: CustomerData['address']) {
  return {
    cep,
    street: street.trim(),
    number: number.trim(),
    complement: orNull(complement),
    neighborhood: neighborhood.trim(),
    city: city.trim(),
  };
}
