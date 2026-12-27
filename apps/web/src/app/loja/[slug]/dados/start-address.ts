import type { CustomerData } from '../../../../lib/customer-data';
import type { ChosenTime } from './chosen-time';

/** The api requires the three: with all of them, the address is shown ready. */
export function isReadyAddress(address: ChosenTime['address']): boolean {
  return Boolean(address?.street && address.neighborhood && address.city);
}

/**
 * A ready address is what the screen shows, so it is what goes. Otherwise, the parts that the CEP
 * knows fill the ones not typed yet. What was typed for another CEP goes away, and the number and
 * the complement stay.
 */
export function startAddress(
  typed: CustomerData['address'],
  { cep, address }: Pick<ChosenTime, 'cep' | 'address'>,
): CustomerData['address'] {
  const keepsTyped = typed.cep === cep && !isReadyAddress(address);
  const keep = (value: string, found: string | null | undefined) =>
    (keepsTyped && value) || (found ?? '');

  return {
    ...typed,
    cep,
    street: keep(typed.street, address?.street),
    neighborhood: keep(typed.neighborhood, address?.neighborhood),
    city: keep(typed.city, address?.city),
  };
}
