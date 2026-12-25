import { readPrice } from './price';

// The limits of the api.
const MAX_NAME = 80;
const MAX_DESCRIPTION = 1000;

/** As the api does: an emoji is one, and not the two of `length`. */
const countCharacters = (text: string) => [...text].length;

export interface ProductValues {
  name: string;
  description: string | null;
  priceCents: number;
}

export type ProductErrors = Partial<Record<'name' | 'description' | 'price', string>>;

/** What the api takes from the typed texts, or all that has to be fixed. */
export function readProductForm(typed: {
  name: string;
  description: string;
  price: string;
}): { values: ProductValues } | { errors: ProductErrors } {
  const name = typed.name.trim();
  const description = typed.description.trim();
  const price = readPrice(typed.price);
  const errors: ProductErrors = {};

  if (!name) errors.name = 'Informe o nome do arranjo.';
  if (countCharacters(name) > MAX_NAME) errors.name = 'Use até 80 caracteres.';
  if (countCharacters(description) > MAX_DESCRIPTION)
    errors.description = 'Use até 1.000 caracteres.';
  if ('error' in price) errors.price = price.error;

  if ('error' in price || Object.keys(errors).length > 0) return { errors };
  return { values: { name, description: description || null, priceCents: price.cents } };
}
