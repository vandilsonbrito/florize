import { describe, expect, it } from 'vitest';
import { getMissingMessage } from './publication-messages';

describe('getMissingMessage, when saving a published store', () => {
  it('CONF-46 asks for a phone or to unpublish', () => {
    expect(getMissingMessage('save', 'phone')).toBe(
      'Informe um telefone ou despublique a loja antes.',
    );
  });

  it('CONF-28 asks for a delivery area or to unpublish', () => {
    expect(getMissingMessage('save', 'deliveryMethod')).toBe(
      'Cadastre uma área de entrega ativa ou despublique a loja antes.',
    );
  });

  it('CONF-47 asks for an address, to turn off the pickup or to unpublish', () => {
    expect(getMissingMessage('save', 'pickupAddress')).toBe(
      'Informe um endereço, desligue a retirada ou despublique a loja antes.',
    );
  });
});

describe('getMissingMessage, when publishing', () => {
  it.each([
    ['CONF-27', 'phone', 'Informe e salve um telefone para publicar.'],
    ['CONF-52', 'pickupAddress', 'Informe e salve um endereço para retirada antes de publicar.'],
    ['CONF-28', 'deliveryMethod', 'Cadastre uma área de entrega ativa para publicar.'],
  ])('%s says what is missing: %s', (_, path, text) => {
    expect(getMissingMessage('publish', path)).toBe(text);
  });
});
