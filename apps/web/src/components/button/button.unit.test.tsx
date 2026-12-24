import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('is a button that does not send a form, unless the page asks for it', () => {
    expect(renderToStaticMarkup(<Button>Voltar</Button>)).toMatch(/^<button type="button"/);
    expect(renderToStaticMarkup(<Button type="submit">Salvar</Button>)).toContain('type="submit"');
  });

  it('is a link when it has an address', () => {
    const html = renderToStaticMarkup(<Button href="/painel/produtos/novo">Novo produto</Button>);

    expect(html).toMatch(/^<a [^>]*href="\/painel\/produtos\/novo"/);
    expect(html).toContain('Novo produto');
    expect(html).not.toContain('<button');
  });

  it('passes on what describes it', () => {
    const html = renderToStaticMarkup(<Button aria-describedby="help">Salvar</Button>);

    expect(html).toContain('aria-describedby="help"');
    expect(html).not.toContain('aria-busy');
  });
});
