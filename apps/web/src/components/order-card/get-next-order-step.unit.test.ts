import { describe, expect, it } from 'vitest';
import type { FulfillmentType, OrderStatus } from '../../lib/order-types';
import { getNextOrderStep, type OrderStep } from './get-next-order-step';

const START: OrderStep = { next: 'in_preparation', label: 'Iniciar preparo' };
const FINISH: OrderStep = { next: 'ready', label: 'Marcar pronto' };
const SEND: OrderStep = { next: 'out_for_delivery', label: 'Marcar saída' };
const COMPLETE: OrderStep = { next: 'completed', label: 'Concluir' };

const CASES: [string, OrderStatus, FulfillmentType, OrderStep | null][] = [
  ['DSYS-102', 'confirmed', 'delivery', START],
  ['DSYS-102', 'confirmed', 'pickup', START],
  ['DSYS-103', 'in_preparation', 'delivery', FINISH],
  ['DSYS-103', 'in_preparation', 'pickup', FINISH],
  ['DSYS-104', 'ready', 'delivery', SEND],
  ['DSYS-105', 'ready', 'pickup', COMPLETE],
  ['DSYS-105', 'out_for_delivery', 'delivery', COMPLETE],
  // An order for pickup never goes out, so there is nothing to offer.
  ['DSYS-106', 'out_for_delivery', 'pickup', null],
  ['DSYS-106', 'pending_payment', 'delivery', null],
  ['DSYS-106', 'pending_payment', 'pickup', null],
  ['DSYS-106', 'completed', 'delivery', null],
  ['DSYS-106', 'completed', 'pickup', null],
  ['DSYS-106', 'expired', 'delivery', null],
  ['DSYS-106', 'expired', 'pickup', null],
  ['DSYS-106', 'cancelled', 'delivery', null],
  ['DSYS-106', 'cancelled', 'pickup', null],
];

describe('getNextOrderStep', () => {
  it.each(CASES)('%s gives the next step of %s for %s', (_, status, fulfillment, step) => {
    expect(getNextOrderStep(status, fulfillment)).toEqual(step);
  });
});
