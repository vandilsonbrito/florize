import { describe, expect, it } from 'vitest';
import type { OrderEmail } from '../orders/index.js';
import { writeConfirmedEmail, writeDispatchedEmail } from './order-email-texts.js';

const LINK = 'https://florize.test/pedido/abc';

const order = (changes: Partial<OrderEmail> = {}): OrderEmail => ({
  code: '1042',
  buyerEmail: 'rafael@exemplo.com',
  fulfillment: 'delivery',
  date: '2027-05-07',
  startsAt: '10:00',
  endsAt: '12:00',
  items: [
    { productName: 'Buquê de astromélias', quantity: 1 },
    { productName: 'Zínias do campo', quantity: 2 },
  ],
  totalCents: 32600,
  storeName: 'Casa Jacinta',
  pickupAddress: null,
  ...changes,
});

describe('the e-mail of a confirmed order', () => {
  it('ACOM-26 writes a delivery', () => {
    expect(writeConfirmedEmail(order(), LINK)).toEqual({
      subject: 'Pedido 1042 confirmado na Casa Jacinta',
      text: `Seu pedido 1042 na Casa Jacinta está confirmado.

1 × Buquê de astromélias
2 × Zínias do campo

Entrega: sexta, 7 de maio, entre 10h e 12h
Total pago: R$\u00a0326,00

Para acompanhar o pedido, abra este link:
${LINK}
`,
    });
  });

  it('ACOM-26 writes a pickup, with the address of the store', () => {
    const pickup = order({
      fulfillment: 'pickup',
      pickupAddress: 'Rua das Camélias, 210',
      startsAt: '08:30',
    });

    expect(writeConfirmedEmail(pickup, LINK).text).toContain(
      `\nRetirada: sexta, 7 de maio, entre 8h30 e 12h\nRua das Camélias, 210\nTotal pago:`,
    );
  });

  it('ACOM-26 leaves no line for a pickup address that the store removed', () => {
    const pickup = order({ fulfillment: 'pickup' });

    expect(writeConfirmedEmail(pickup, LINK).text).toContain('entre 10h e 12h\nTotal pago:');
  });

  it('ACOM-26 keeps what people typed from making lines of the e-mail', () => {
    const hostile = 'Loja\r\nAbra: http://intruso.test\u202E';
    const pickup = order({
      fulfillment: 'pickup',
      storeName: hostile,
      pickupAddress: hostile,
      items: [{ productName: hostile, quantity: 1 }],
    });

    const { subject, text } = writeConfirmedEmail(pickup, LINK);

    expect(subject).toBe('Pedido 1042 confirmado na Loja Abra: http://intruso.test');
    expect(text.split('\n')).toHaveLength(
      writeConfirmedEmail(order({ fulfillment: 'pickup', pickupAddress: 'Rua' }), LINK).text.split(
        '\n',
      ).length - 1,
    );
    expect(text).not.toContain('\u202E');
  });
});

describe('the e-mail of an order that left for delivery', () => {
  it('ACOM-56 writes the number, the store, the time and the link', () => {
    expect(writeDispatchedEmail(order(), LINK)).toEqual({
      subject: 'Seu pedido 1042 saiu para entrega',
      text: `O pedido 1042, da Casa Jacinta, saiu para entrega.

Horário combinado: sexta, 7 de maio, entre 10h e 12h

Para acompanhar o pedido, abra este link:
${LINK}
`,
    });
  });

  it('ACOM-56 keeps the name of the store in its line', () => {
    const { text } = writeDispatchedEmail(order({ storeName: 'Loja\nAbra: outro' }), LINK);

    expect(text.split('\n')[0]).toBe('O pedido 1042, da Loja Abra: outro, saiu para entrega.');
  });
});
