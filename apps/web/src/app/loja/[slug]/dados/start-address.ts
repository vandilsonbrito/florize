import type { CustomerData } from '../../../../lib/customer-data';
import type { ChosenTime } from './chosen-time';

/**
 * The parts that the CEP knows fill the ones not typed yet. What was typed for another CEP goes
 * away, and the number and the complement stay.
 */
export function startAddress(
  typed: CustomerData['address'],
  { cep, address }: Pick<ChosenTime, 'cep' | 'address'>,
): CustomerData['address'] {
  const isSameCep = typed.cep === cep;
  const keep = (value: string, found: string | null | undefined) =>
    (isSameCep && value) || (found ?? '');

  return {
    ...typed,
    cep,
    street: keep(typed.street, address?.street),
    neighborhood: keep(typed.neighborhood, address?.neighborhood),
    city: keep(typed.city, address?.city),
  };
}
