import { formatCep } from '../../../components/cep-field/cep';
import type { ApiFailure } from '../../../lib/api-client';

/** Which area the range crosses. The api cannot say it when that area changed meanwhile. */
export function getOverlapMessage({ details }: ApiFailure): string {
  if (!details) return 'A faixa cruza com a de outra área ligada.';
  const { name, cepStart, cepEnd } = details as Record<'name' | 'cepStart' | 'cepEnd', string>;
  return `A faixa cruza com a da área ${name}, de ${formatCep(cepStart)} a ${formatCep(cepEnd)}.`;
}
