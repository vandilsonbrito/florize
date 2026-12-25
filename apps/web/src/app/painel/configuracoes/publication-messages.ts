/** What the person wanted to do when the publication rule refused it. */
export type PublicationAction = 'save';

const MISSING_MESSAGES: Record<PublicationAction, Record<string, string>> = {
  save: {
    phone: 'Informe um telefone ou despublique a loja antes.',
    pickupAddress: 'Informe um endereço, desligue a retirada ou despublique a loja antes.',
  },
};

/** `path` is what is missing, as the api names it. */
export function getMissingMessage(action: PublicationAction, path: string): string | undefined {
  return MISSING_MESSAGES[action][path];
}
