import { describe, expect, it } from 'vitest';
import { buildOrderTimeline } from '../../../components/timeline/build-order-timeline';
import {
  describeStatus,
  showsChangeNotice,
  talkMessage,
  type TrackedOrder,
} from './tracking-texts';

const ORDER: TrackedOrder = {
  status: 'confirmed',
  fulfillment: 'delivery',
  date: '2027-05-07',
  startsAt: '10:00',
  endsAt: '12:00',
  storeName: 'Casa Jacinta',
};

const ARRIVES = 'A entrega chega sexta, 7 de maio, entre 10h e 12h.';
const LEAVES = 'A entrega sai para chegar sexta, 7 de maio, entre 10h e 12h.';
const COLLECT = 'Retire sexta, 7 de maio, entre 10h e 12h.';
const THANKS = 'Obrigado por comprar na Casa Jacinta.';

describe('what the page of an order says', () => {
  it.each([
    ['confirmed', 'delivery', 'Seu pedido está confirmado', ARRIVES],
    ['confirmed', 'pickup', 'Seu pedido está confirmado', COLLECT],
    ['in_preparation', 'delivery', 'Estamos montando seus arranjos', LEAVES],
    ['in_preparation', 'pickup', 'Estamos montando seus arranjos', COLLECT],
    ['ready', 'delivery', 'Seus arranjos estão prontos', LEAVES],
    ['ready', 'pickup', 'Seus arranjos estão prontos para retirar', COLLECT],
    ['out_for_delivery', 'delivery', 'Suas flores saíram para entrega', ARRIVES],
    ['completed', 'delivery', 'Seu pedido foi entregue', THANKS],
    ['completed', 'pickup', 'Seu pedido foi retirado', THANKS],
  ] as const)('ACOM-58 says %s of a %s', (status, fulfillment, title, sentence) => {
    const day = 'sexta, 7 de maio, entre 10h e 12h.';
    const agreed = `${fulfillment === 'delivery' ? 'Entrega' : 'Retirada'} de ${day}`;

    expect(describeStatus({ ...ORDER, status, fulfillment }, '2027-05-06')).toEqual({
      title,
      sentence,
      agreed: status === 'completed' ? agreed : null,
    });
  });

  it.each([
    ['delivery', 'A entrega chega hoje, entre 10h e 12h.'],
    ['pickup', 'Retire hoje, entre 10h e 12h.'],
  ] as const)('ACOM-39 writes "hoje" in place of the date of a %s', (fulfillment, sentence) => {
    expect(describeStatus({ ...ORDER, fulfillment }, '2027-05-07').sentence).toBe(sentence);
  });

  it.each([
    ['delivery', '2027-05-06', 'Entrega de sexta, 7 de maio, entre 10h e 12h.'],
    ['pickup', '2027-05-07', 'Retirada de hoje, entre 10h e 12h.'],
  ] as const)(
    'ACOM-02 keeps the day and the time of a %s that is done',
    (fulfillment, today, agreed) => {
      const done = { ...ORDER, status: 'completed' as const, fulfillment };

      expect(describeStatus(done, today).agreed).toBe(agreed);
    },
  );

  it.each(['confirmed', 'in_preparation', 'ready'] as const)(
    'ACOM-43 asks to talk before a delivery that is %s leaves',
    (status) => {
      expect(showsChangeNotice(status, 'delivery')).toBe(true);
    },
  );

  it.each([
    ['confirmed', 'pickup'],
    ['in_preparation', 'pickup'],
    ['ready', 'pickup'],
    ['completed', 'pickup'],
    ['out_for_delivery', 'delivery'],
    ['completed', 'delivery'],
  ] as const)('ACOM-44 leaves the notice out of %s, %s', (status, fulfillment) => {
    expect(showsChangeNotice(status, fulfillment)).toBe(false);
  });

  it('ACOM-23 writes the message with the number of the order and nothing else of it', () => {
    expect(talkMessage('1042')).toBe('Olá! Quero falar sobre o pedido 1042.');
  });
});

describe('the steps on the page of an order', () => {
  const labels = (fulfillment: 'delivery' | 'pickup') =>
    buildOrderTimeline({ status: 'confirmed', fulfillment, details: {} }).map(({ label }) => label);

  it('ACOM-03 has the five steps of a delivery, in order', () => {
    expect(labels('delivery')).toEqual([
      'Pagamento confirmado',
      'Em preparo',
      'Pronto',
      'Saiu para entrega',
      'Entregue',
    ]);
  });

  it('ACOM-04 has the four steps of a pickup, in order', () => {
    expect(labels('pickup')).toEqual([
      'Pagamento confirmado',
      'Em preparo',
      'Pronto para retirar',
      'Retirado',
    ]);
  });
});
