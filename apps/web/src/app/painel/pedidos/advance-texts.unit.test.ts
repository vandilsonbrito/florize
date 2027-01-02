import { describe, expect, it } from 'vitest';
import type { FulfillmentType, OrderStatus } from '../../../lib/order-types';
import { describeOtherChange, getAdvanceStep } from './advance-texts';

type Case = [string, OrderStatus, FulfillmentType, OrderStatus, string, string];

// The criterion, where the order is, and what the list and the order call the step.
const STEPS: Case[] = [
  ['PEDI-34', 'confirmed', 'delivery', 'in_preparation', 'Iniciar preparo', 'Iniciar preparo'],
  ['PEDI-35', 'in_preparation', 'delivery', 'ready', 'Marcar pronto', 'Marcar como pronto'],
  ['PEDI-36', 'ready', 'delivery', 'out_for_delivery', 'Marcar saída', 'Marcar saída para entrega'],
  ['PEDI-37', 'ready', 'pickup', 'completed', 'Entregar', 'Concluir pedido'],
  ['PEDI-38', 'out_for_delivery', 'delivery', 'completed', 'Concluir', 'Concluir pedido'],
];

describe('getAdvanceStep', () => {
  it.each(STEPS)('%s takes an order in %s, for %s, to %s', (_, status, type, next, list, one) => {
    expect(getAdvanceStep(status, type, 'list')).toEqual({ next, label: list });
    expect(getAdvanceStep(status, type, 'order')).toEqual({ next, label: one });
  });

  it.each<OrderStatus>(['pending_payment', 'completed', 'expired', 'cancelled'])(
    'PEDI-32 offers no step in %s',
    (status) => {
      expect(getAdvanceStep(status, 'delivery', 'order')).toBeNull();
      expect(getAdvanceStep(status, 'pickup', 'list')).toBeNull();
    },
  );
});

describe('describeOtherChange', () => {
  const change = { version: 3, changedAt: '2027-05-07T12:50:00.000Z' };

  it.each<[OrderStatus, string | null, string]>([
    ['in_preparation', 'Júlio Peres', 'Júlio já iniciou este preparo às 9h50'],
    ['ready', 'Júlio Peres', 'Júlio já marcou este pedido como pronto às 9h50'],
    ['out_for_delivery', 'Tainá Rocha', 'Tainá já marcou a saída deste pedido às 9h50'],
    ['completed', 'Marina Lopes', 'Marina já concluiu este pedido às 9h50'],
    ['confirmed', null, 'O pagamento deste pedido já foi confirmado às 9h50'],
    ['expired', null, 'A reserva deste pedido já expirou às 9h50'],
    ['cancelled', null, 'Este pedido já foi cancelado às 9h50'],
  ])('PEDI-51 says who changed the order to %s', (status, actorName, text) => {
    expect(describeOtherChange({ ...change, status, actorName }, 'America/Sao_Paulo')).toBe(text);
  });
});
