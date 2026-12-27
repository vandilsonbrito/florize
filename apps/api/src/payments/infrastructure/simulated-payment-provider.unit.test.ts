import { describe, expect, it } from 'vitest';
import { FakePaymentProvider } from '../../../test/fake-payment-provider.js';
import { SimulatedPaymentProvider } from './simulated-payment-provider.js';

const REQUEST = {
  amountCents: 32600,
  code: '1001',
  minutes: 15,
  returnUrl: 'http://localhost:3000/loja/casa-jacinta/pagamento/abc',
};

describe('simulated payment provider', () => {
  const provider = new SimulatedPaymentProvider();

  it('CHEC-46 gives as the page of payment the address to come back to', async () => {
    const first = await provider.createCheckout(REQUEST);
    const second = await provider.createCheckout(REQUEST);

    expect(first.url).toBe(REQUEST.returnUrl);
    expect(first.id).toMatch(/^sim_/);
    expect(second.id).not.toBe(first.id);
  });

  it('CHEC-46 never says that something was paid, and cancels without complaint', async () => {
    const { id } = await provider.createCheckout(REQUEST);

    await expect(provider.isPaid()).resolves.toBe(false);
    await expect(provider.cancel()).resolves.toBeUndefined();
    await expect(provider.isPaid()).resolves.toBe(false);
    expect(id).toBeDefined();
  });
});

describe('payment provider of the tests', () => {
  it('CHEC-46 creates a page, fails or stays silent, as the test chooses', async () => {
    const provider = new FakePaymentProvider();

    await expect(provider.createCheckout(REQUEST)).resolves.toEqual({
      id: 'fake_1',
      url: 'https://pay.example.com/fake_1',
    });
    provider.opening = 'failure';
    await expect(provider.createCheckout(REQUEST)).rejects.toThrow('the provider failed');
    provider.opening = 'silence';
    const answer = provider.createCheckout(REQUEST).then(() => 'answered');
    const later = new Promise((resolve) => setImmediate(resolve, 'silent'));
    await expect(Promise.race([answer, later])).resolves.toBe('silent');
    expect(provider.requests).toEqual([REQUEST, REQUEST, REQUEST]);
  });

  it('CHEC-46 says paid or not paid, and keeps what was cancelled', async () => {
    const provider = new FakePaymentProvider();

    await expect(provider.isPaid('fake_1')).resolves.toBe(false);
    provider.isAnswerPaid = true;
    await expect(provider.isPaid('fake_1')).resolves.toBe(true);
    await provider.cancel('fake_1');
    expect(provider.cancelled).toEqual(['fake_1']);
  });
});
