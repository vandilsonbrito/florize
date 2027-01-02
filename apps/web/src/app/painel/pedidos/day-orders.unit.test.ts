import { describe, expect, it } from 'vitest';
import type { OrderStatus } from '../../../lib/order-types';
import {
  countByFilter,
  filterOrders,
  groupBySlot,
  summarizeToPrepare,
  type DayOrder,
  type Slot,
} from './day-orders';

const EIGHT: Slot = { id: 'w8', startsAt: '08:00', endsAt: '10:00', capacity: 6, reserved: 6 };
const TEN: Slot = { id: 'w10', startsAt: '10:00', endsAt: '12:00', capacity: 10, reserved: 7 };

const STATUSES: OrderStatus[] = [
  'pending_payment',
  'confirmed',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
  'expired',
  'cancelled',
];

function order(code: string, status: OrderStatus, change: Partial<DayOrder> = {}): DayOrder {
  return {
    id: `id-${code}`,
    code,
    version: 1,
    status,
    units: 1,
    fulfillment: 'delivery',
    recipientName: 'Paulo Reis',
    neighborhood: 'Centro',
    reservationEndsAt: '2027-05-06T16:32:00.000Z',
    items: [{ productId: 'p1', productName: 'Tulipas', quantity: 1, hasMessage: false }],
    slot: TEN,
    ...change,
  };
}

const everyStatus = STATUSES.map((status, index) => order(String(1000 + index), status));

const statusesOf = (orders: DayOrder[]) => orders.map(({ status }) => status);

describe('the orders of a day', () => {
  it('PEDI-02 groups by the reserved time, in order of start', () => {
    const groups = groupBySlot([
      order('1037', 'confirmed'),
      order('1036', 'confirmed', { slot: EIGHT }),
      order('1042', 'confirmed'),
    ]);

    expect(groups.map(({ slot }) => slot)).toEqual([EIGHT, TEN]);
    expect(groups.map(({ orders }) => orders.map(({ code }) => code))).toEqual([
      ['1036'],
      ['1037', '1042'],
    ]);
  });

  it('PEDI-04 keeps the taken vacancies and the capacity that the api counts', () => {
    const [group] = groupBySlot([order('1043', 'pending_payment')]);

    expect(group!.slot).toMatchObject({ reserved: 7, capacity: 10 });
  });

  it.each([
    [5, false],
    [6, true],
    [7, true],
  ])('PEDI-05 with %i of 6 vacancies taken is full: %s', (reserved, isFull) => {
    const slot = { ...EIGHT, reserved };

    expect(groupBySlot([order('1036', 'ready', { slot })])[0]!.isFull).toBe(isFull);
  });

  const item = (productName: string, quantity: number) => ({
    productId: productName,
    productName,
    quantity,
    hasMessage: false,
  });

  it('PEDI-06 adds only the arrangements of what is confirmed or in preparation', () => {
    const orders = STATUSES.map((status, index) =>
      order(String(1000 + index), status, { items: [item('Tulipas', 2)] }),
    );

    expect(summarizeToPrepare(orders).total).toBe(4);
  });

  it('PEDI-07 says how many of each product, the most first, by its full name', () => {
    const summary = summarizeToPrepare([
      order('1', 'confirmed', {
        items: [item('Zínias do campo', 1), item('Buquê de astromélias', 2)],
      }),
      order('2', 'in_preparation', { items: [item('Buquê de astromélias', 1)] }),
      order('3', 'confirmed', { items: [item('Anêmonas', 1)] }),
      order('4', 'ready', { items: [item('Lavandas no vaso', 9)] }),
    ]);

    expect(summary).toEqual({
      total: 5,
      products: [
        { name: 'Buquê de astromélias', quantity: 3 },
        { name: 'Zínias do campo', quantity: 1 },
        { name: 'Anêmonas', quantity: 1 },
      ],
    });
  });

  it('PEDI-07 keeps equal quantities in the order of the screen', () => {
    const { products } = summarizeToPrepare([
      order('2', 'confirmed', { slot: TEN, items: [item('Anêmonas', 1)] }),
      order('3', 'confirmed', { slot: EIGHT, items: [item('Zínias do campo', 1)] }),
      order('1', 'confirmed', { slot: TEN, items: [item('Tulipas', 1)] }),
    ]);

    expect(products.map(({ name }) => name)).toEqual(['Zínias do campo', 'Tulipas', 'Anêmonas']);
  });

  it.each([
    ['all', STATUSES.slice(0, 6)],
    ['awaiting', ['pending_payment']],
    ['toPrepare', ['confirmed']],
    ['inPreparation', ['in_preparation']],
    ['ready', ['ready']],
    ['outForDelivery', ['out_for_delivery']],
    ['completed', ['completed']],
    ['cancelled', ['expired', 'cancelled']],
  ] as const)('PEDI-11 shows in "%s" only its orders', (filter, statuses) => {
    expect(statusesOf(filterOrders(everyStatus, filter))).toEqual(statuses);
  });

  it('PEDI-12 counts the orders of the date in each filter', () => {
    const filters = countByFilter([...everyStatus, order('2000', 'confirmed')]);

    expect(filters.map(({ label, count }) => `${label} (${count})`)).toEqual([
      'Todos (7)',
      'Aguardando pagamento (1)',
      'Para preparar (2)',
      'Em preparo (1)',
      'Prontos (1)',
      'Em entrega (1)',
      'Concluídos (1)',
      'Cancelados (2)',
    ]);
  });

  it('PEDI-91 leaves the cancelled and the expired out of "Todos", in the list and the count', () => {
    const orders = [order('1', 'cancelled'), order('2', 'expired')];

    expect(filterOrders(orders, 'all')).toEqual([]);
    expect(countByFilter(orders)[0]).toEqual({ id: 'all', label: 'Todos', count: 0 });
  });

  it('PEDI-94 orders each time by status and then by number', () => {
    const [group] = groupBySlot([
      order('1001', 'completed'),
      order('1002', 'pending_payment'),
      order('1003', 'out_for_delivery'),
      order('1004', 'ready'),
      order('1005', 'in_preparation'),
      order('10000', 'confirmed'),
      order('9999', 'confirmed'),
    ]);

    expect(group!.orders.map(({ code }) => code)).toEqual([
      '9999',
      '10000',
      '1005',
      '1004',
      '1003',
      '1002',
      '1001',
    ]);
  });
});
