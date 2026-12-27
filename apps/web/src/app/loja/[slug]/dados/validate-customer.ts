import { countCharacters } from '../../../../lib/cart/cart';
import type { CustomerData } from '../../../../lib/customer-data';

/** By the path of the field in the api, as in `buyer.email`. */
export type FieldCodes = Record<string, string>;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// What people write around the numbers.
const PHONE = /^[\d\s()+-]*$/;
const PHONE_LENGTH = 11;

export const onlyDigits = (text: string) => text.replace(/\D/g, '');

const isPhone = (text: string) => PHONE.test(text) && onlyDigits(text).length === PHONE_LENGTH;

/** The code of a required text of up to `max` characters. */
function checkText(text: string, max: number): string | undefined {
  const value = text.trim();
  if (!value) return 'REQUIRED';
  return countCharacters(value) > max ? 'TOO_LONG' : undefined;
}

function checkEmail(email: string): string | undefined {
  const code = checkText(email, 254);
  return code ?? (EMAIL.test(email.trim()) ? undefined : 'INVALID_EMAIL');
}

function checkPhone(phone: string): string | undefined {
  if (!phone.trim()) return 'REQUIRED';
  return isPhone(phone) ? undefined : 'INVALID_PHONE';
}

/** `typed` when the CEP missed a part of the address, and `none` without a delivery. */
export type AddressKind = 'ready' | 'typed' | 'none';

const checkOptional = (text: string, max: number): string | undefined =>
  countCharacters(text.trim()) > max ? 'TOO_LONG' : undefined;

function checkAddress(address: CustomerData['address'], kind: AddressKind) {
  if (kind === 'none') return {};
  const typed = {
    'address.street': checkText(address.street, 120),
    'address.neighborhood': checkText(address.neighborhood, 80),
    'address.city': checkText(address.city, 80),
  };
  return {
    ...(kind === 'typed' && typed),
    'address.number': checkText(address.number, 10),
    'address.complement': checkOptional(address.complement, 60),
  };
}

export function validateCustomer(
  { buyer, isGift, recipient, address }: CustomerData,
  addressKind: AddressKind = 'none',
): FieldCodes {
  const codes: Record<string, string | undefined> = {
    'buyer.name': checkText(buyer.name, 120),
    'buyer.email': checkEmail(buyer.email),
    'buyer.phone': checkPhone(buyer.phone),
    'recipient.name': isGift ? checkText(recipient.name, 120) : undefined,
    'recipient.phone': isGift && recipient.phone.trim() ? checkPhone(recipient.phone) : undefined,
    ...checkAddress(address, addressKind),
  };
  return Object.fromEntries(Object.entries(codes).filter(([, code]) => code)) as FieldCodes;
}
