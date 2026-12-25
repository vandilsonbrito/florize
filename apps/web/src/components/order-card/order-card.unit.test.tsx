import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { FulfillmentType, OrderStatus } from '../../lib/order-types';
import { OrderCard } from './order-card';

const readText = (html: string) => html.replace(/<[^>]*>/g, '');

function renderCard(status: OrderStatus, fulfillment: FulfillmentType, saving?: boolean): string {
  return renderToStaticMarkup(
    <OrderCard
      quantity={2}
      title="Buquê de astromélias"
      details="Pedido 1036, 8h às 10h, com cartão"
      status={status}
      fulfillment={fulfillment}
      saving={saving}
      onAdvance={() => undefined}
    />,
  );
}

const readButtons = (html: string) =>
  [...html.matchAll(/<button.*?<\/button>/g)].map(([button]) => readText(button));

describe('OrderCard', () => {
  it.each<[string, OrderStatus, FulfillmentType, string]>([
    ['DSYS-102', 'confirmed', 'delivery', 'Iniciar preparo'],
    ['DSYS-102', 'confirmed', 'pickup', 'Iniciar preparo'],
    ['DSYS-103', 'in_preparation', 'delivery', 'Marcar pronto'],
    ['DSYS-103', 'in_preparation', 'pickup', 'Marcar pronto'],
    ['DSYS-104', 'ready', 'delivery', 'Marcar saída'],
    ['DSYS-105', 'ready', 'pickup', 'Concluir'],
    ['DSYS-105', 'out_for_delivery', 'delivery', 'Concluir'],
  ])('%s offers only one action while %s for %s: %s', (_, status, fulfillment, label) => {
    expect(readButtons(renderCard(status, fulfillment))).toEqual([label]);
  });

  it.each<OrderStatus>(['pending_payment', 'completed', 'expired', 'cancelled'])(
    'DSYS-106 offers no action while %s',
    (status) => {
      expect(readButtons(renderCard(status, 'delivery'))).toEqual([]);
      expect(readButtons(renderCard(status, 'pickup'))).toEqual([]);
    },
  );

  it('shows the quantity first, then the order and its status', () => {
    expect(readText(renderCard('pending_payment', 'delivery'))).toBe(
      '2Buquê de astroméliasPedido 1036, 8h às 10h, com cartãoAguardando pagamento',
    );
  });

  it('is busy while it saves', () => {
    expect(renderCard('confirmed', 'delivery', true)).toContain('aria-busy="true"');
    expect(renderCard('confirmed', 'delivery', false)).not.toContain('aria-busy');
  });
});
