import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ExtraExample } from '../../app/componentes/examples/card';
import { Button } from '../button/button';
import { Card } from './card';

describe('Card', () => {
  it('has a title of level 2, unless the page asks for another', () => {
    expect(renderToStaticMarkup(<Card title="Destinatário">Batel</Card>)).toMatch(
      /^<section[^>]*><h2[^>]*>Destinatário<\/h2><div[^>]*>Batel<\/div><\/section>$/,
    );
    expect(
      renderToStaticMarkup(
        <Card title="Destinatário" headingLevel={3}>
          Batel
        </Card>,
      ),
    ).toMatch(/<h3[^>]*>Destinatário<\/h3>/);
  });

  it('shows the actions after the content', () => {
    const html = renderToStaticMarkup(
      <Card title="Datas fechadas" actions={<Button>Fechar uma data</Button>}>
        Nenhuma data
      </Card>,
    );

    expect(html.replace(/<[^>]*>/g, '|').replace(/\|+/g, '|')).toBe(
      '|Datas fechadas|Nenhuma data|Fechar uma data|',
    );
  });

  it('DSYS-116 has the content of the document in the components page', () => {
    const html = renderToStaticMarkup(<ExtraExample />);

    for (const text of [
      'Destinatário',
      'Célia Nogueira',
      'Rua Fictícia, 85, ap. 32',
      'Batel, Curitiba',
    ]) {
      expect(html).toContain(text);
    }
  });
});
