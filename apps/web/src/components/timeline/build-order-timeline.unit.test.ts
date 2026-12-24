import { describe, expect, it } from 'vitest';
import { buildOrderTimeline, type OrderTimelineInput } from './build-order-timeline';

const DETAILS = { confirmed: 'qui., 6 de maio, 13h15', in_preparation: 'hoje, 9h50' };

/** Each step in one line, as in "done: Em preparo". */
function readSteps(status: OrderTimelineInput['status'], fulfillment: 'delivery' | 'pickup') {
  return buildOrderTimeline({ status, fulfillment, details: {} }).map(
    ({ state, label }) => `${state}: ${label}`,
  );
}

describe('buildOrderTimeline', () => {
  it.each([
    ['confirmed', 0],
    ['in_preparation', 1],
    ['ready', 2],
    ['out_for_delivery', 3],
    ['completed', 4],
  ] as const)('DSYS-112 has one current step in a delivery that is %s', (status, current) => {
    const steps = ['Pagamento confirmado', 'Em preparo', 'Pronto', 'Saiu para entrega', 'Entregue'];

    expect(readSteps(status, 'delivery')).toEqual(
      steps.map((label, index) => {
        if (index === current) return `current: ${label}`;
        return index < current ? `done: ${label}` : `upcoming: ${label}`;
      }),
    );
  });

  it('DSYS-113 has the 4 steps of a pickup, without "Saiu para entrega"', () => {
    expect(readSteps('ready', 'pickup')).toEqual([
      'done: Pagamento confirmado',
      'done: Em preparo',
      'current: Pronto para retirar',
      'upcoming: Retirado',
    ]);
    expect(readSteps('completed', 'pickup')).toEqual([
      'done: Pagamento confirmado',
      'done: Em preparo',
      'done: Pronto para retirar',
      'current: Retirado',
    ]);
  });

  it('gives the details of the steps that already happened', () => {
    const steps = buildOrderTimeline({
      status: 'in_preparation',
      fulfillment: 'delivery',
      details: DETAILS,
    });

    expect(steps.map(({ id, detail }) => [id, detail])).toEqual([
      ['confirmed', 'qui., 6 de maio, 13h15'],
      ['in_preparation', 'hoje, 9h50'],
      ['ready', undefined],
      ['out_for_delivery', undefined],
      ['completed', undefined],
    ]);
  });

  it('gives no date to a step that is still to come', () => {
    const steps = buildOrderTimeline({
      status: 'confirmed',
      fulfillment: 'pickup',
      details: DETAILS,
    });

    expect(steps.map(({ detail }) => detail)).toEqual([
      'qui., 6 de maio, 13h15',
      undefined,
      undefined,
      undefined,
    ]);
  });
});
