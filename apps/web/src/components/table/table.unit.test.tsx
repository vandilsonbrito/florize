import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Table } from './table';

const AREAS = [
  { name: 'Batel', fee: 'R$ 18,00' },
  { name: 'Centro', fee: 'R$ 15,00' },
];

describe('Table', () => {
  const html = renderToStaticMarkup(
    <Table
      label="Áreas de entrega"
      columns={[
        { id: 'name', header: 'Área', render: (area) => area.name },
        { id: 'fee', header: 'Taxa', align: 'end', render: (area) => <b>{area.fee}</b> },
      ]}
      rows={AREAS}
      getRowKey={(area) => area.name}
    />,
  );

  it('has a header in each column', () => {
    expect(html.match(/<th scope="col"[^>]*>[^<]*/g)).toEqual([
      '<th scope="col">Área',
      '<th scope="col" data-align="end">Taxa',
    ]);
  });

  it('has the first column as the header of the row', () => {
    const body = html.slice(html.indexOf('<tbody>'));

    expect(body).toContain('<tr><th scope="row">Batel</th><td data-align="end">');
    expect(body).toContain('<tr><th scope="row">Centro</th><td data-align="end">');
    expect(body).toContain('<b>R$ 15,00</b>');
  });

  it('has a name for screen readers', () => {
    expect(html).toMatch(/^<div role="region" aria-label="Áreas de entrega"/);
  });
});
