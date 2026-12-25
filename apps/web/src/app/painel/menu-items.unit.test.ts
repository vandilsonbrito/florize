import { expect, it } from 'vitest';
import { getMenuItems } from './menu-items';

it('AUTH-46 gives the owner the six areas, in this order', () => {
  expect(getMenuItems('owner').map(({ label, href }) => [label, href])).toEqual([
    ['Pedidos', '/painel/pedidos'],
    ['Produtos', '/painel/produtos'],
    ['Agenda', '/painel/agenda'],
    ['Áreas de entrega', '/painel/areas'],
    ['Equipe', '/painel/equipe'],
    ['Configurações', '/painel/configuracoes'],
  ]);
});

it('AUTH-47 gives the staff only the three areas of the day', () => {
  expect(getMenuItems('staff').map(({ label }) => label)).toEqual([
    'Pedidos',
    'Produtos',
    'Agenda',
  ]);
});
