import { describe, expect, it } from 'vitest';
import { getMissingMessage } from './publication-messages';

describe('getMissingMessage, when saving a published store', () => {
  it('CONF-46 asks for a phone or to unpublish', () => {
    expect(getMissingMessage('save', 'phone')).toBe(
      'Informe um telefone ou despublique a loja antes.',
    );
  });

  it('CONF-47 asks for an address, to turn off the pickup or to unpublish', () => {
    expect(getMissingMessage('save', 'pickupAddress')).toBe(
      'Informe um endereço, desligue a retirada ou despublique a loja antes.',
    );
  });
});
