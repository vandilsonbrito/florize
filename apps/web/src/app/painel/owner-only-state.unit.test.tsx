import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { OwnerOnlyState } from './owner-only-state';

it('AUTH-48 names any area, with the first name of the owner', () => {
  const html = renderToStaticMarkup(
    <OwnerOnlyState area="o cadastro de produto" ownerName=" Marina  Lopes" />,
  );

  expect(html).toContain('Só a dona ou o dono pode abrir o cadastro de produto</h1>');
  expect(html).toContain(
    'Você entrou como funcionária ou funcionário. Peça a Marina para fazer a mudança.',
  );
});
