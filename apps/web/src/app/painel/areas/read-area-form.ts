import { readAmount } from '../../../lib/read-amount';

// The limits of the api.
const MAX_NAME = 60;
const MAX_FEE_CENTS = 99_999;
const CEP_NUMBERS = 8;
// As the api does: a zero width space, for example, is not a name.
const ONLY_INVISIBLE = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}]*$/u;

const FEE_EXAMPLE = 'Exemplo: 18,00.';

export interface AreaValues {
  name: string;
  cepStart: string;
  cepEnd: string;
  feeCents: number;
}

export type AreaErrors = Partial<Record<'name' | 'cepStart' | 'cepEnd' | 'fee', string>>;

export interface TypedArea {
  name: string;
  /** Only the numbers, as `CepField` gives them. */
  cepStart: string;
  cepEnd: string;
  fee: string;
}

/** What the api takes from the typed texts, or all that has to be fixed. */
export function readAreaForm(typed: TypedArea): { values: AreaValues } | { errors: AreaErrors } {
  const name = typed.name.trim();
  const fee = readFee(typed.fee.trim());
  const errors: AreaErrors = {
    ...checkName(name),
    ...checkRange(typed),
    ...('error' in fee && { fee: fee.error }),
  };

  if ('error' in fee || Object.keys(errors).length > 0) return { errors };
  const { cepStart, cepEnd } = typed;
  return { values: { name, cepStart, cepEnd, feeCents: fee.cents } };
}

function checkName(name: string): AreaErrors {
  if (ONLY_INVISIBLE.test(name)) return { name: 'Informe o nome da área.' };
  // As the api does: an emoji is one, and not the two of `length`.
  if ([...name].length > MAX_NAME) return { name: 'Use até 60 caracteres.' };
  return {};
}

function checkRange({ cepStart, cepEnd }: TypedArea): AreaErrors {
  const errors: AreaErrors = {};
  if (cepStart.length < CEP_NUMBERS) errors.cepStart = 'O CEP precisa de 8 números.';
  if (cepEnd.length < CEP_NUMBERS) errors.cepEnd = 'O CEP precisa de 8 números.';
  // With 8 numbers each, the order of the texts is the order of the numbers.
  if (!errors.cepStart && !errors.cepEnd && cepStart > cepEnd) {
    errors.cepEnd = 'O CEP final deve ser igual ou maior que o inicial.';
  }
  return errors;
}

function readFee(typed: string): { cents: number } | { error: string } {
  if (!typed) return { error: `Informe a taxa. ${FEE_EXAMPLE}` };
  const read = readAmount(typed, FEE_EXAMPLE);
  if ('error' in read) return read;
  if (read.cents > MAX_FEE_CENTS) return { error: 'A taxa máxima é R$ 999,99.' };
  return read;
}
