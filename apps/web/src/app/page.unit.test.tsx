import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import Page from './page';

it('shows the product name and says in Portuguese that the page is provisional', () => {
  const html = renderToStaticMarkup(<Page />);

  expect(html).toContain('<h1>Florize</h1>');
  expect(html).toContain('Página provisória. As telas ainda estão em construção.');
});
