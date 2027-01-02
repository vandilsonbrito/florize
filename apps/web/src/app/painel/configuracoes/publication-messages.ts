import type { ApiFailure } from '../../../lib/api-client';
import { getFieldMessage } from '../../../lib/error-messages';

/** What the person wanted to do when the api refused it. */
export type RefusedAction = 'save' | 'publish';

const MISSING_MESSAGES: Record<RefusedAction, Record<string, string>> = {
  save: {
    phone: 'Informe um telefone ou despublique a loja antes.',
    pickupAddress: 'Informe um endereço, desligue a retirada ou despublique a loja antes.',
    deliveryMethod: 'Cadastre uma área de entrega ativa ou despublique a loja antes.',
  },
  publish: {
    phone: 'Informe e salve um telefone para publicar.',
    pickupAddress: 'Informe e salve um endereço para retirada antes de publicar.',
    deliveryMethod: 'Cadastre uma área de entrega ativa para publicar.',
  },
};

const FIELDS_ON_SCREEN = [
  'name',
  'slug',
  'phone',
  'pickupAddress',
  'timezone',
  'maxAdvanceDays',
  'brandColor',
  'logoPhotoId',
];

/** `path` is what is missing, as the api names it. */
export function getMissingMessage(action: RefusedAction, path: string): string | undefined {
  return MISSING_MESSAGES[action][path];
}

export function getRefusedFieldMessage(
  action: RefusedAction,
  failure: ApiFailure | null,
  name: string,
): string | undefined {
  const code = failure?.fields.find(({ path }) => path === name)?.code;
  if (!code) return undefined;
  const missing = code === 'REQUIRED_TO_PUBLISH' ? getMissingMessage(action, name) : undefined;
  return missing ?? getFieldMessage(name, code);
}

/**
 * What the card of the publication lists. A refusal to publish lists everything. A refusal to save
 * only what has no field, because each field already says what it needs.
 */
export function listCardItems(action: RefusedAction, failure: ApiFailure | null) {
  return (failure?.fields ?? []).flatMap(({ path }) => {
    const text = getMissingMessage(action, path);
    const isInCard = action === 'publish' || !FIELDS_ON_SCREEN.includes(path);
    return text && isInCard ? [{ path, text }] : [];
  });
}

/** A refusal that no field and no item of the card explains needs a general text. */
export function needsGeneralMessage({ fields }: ApiFailure): boolean {
  const isExplained = ({ path }: { path: string }) =>
    FIELDS_ON_SCREEN.includes(path) || path === 'deliveryMethod';
  return fields.length === 0 || !fields.every(isExplained);
}
