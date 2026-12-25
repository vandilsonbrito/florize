import { Hourglass } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ScreenState } from './screen-state';

describe('ScreenState', () => {
  it('shows the icon, what happened, what was kept and the way to start again', () => {
    const html = renderToStaticMarkup(
      <ScreenState
        icon={<Hourglass />}
        title="Sua reserva de 20 minutos terminou"
        action={<a href="#horarios">Escolher horário de novo</a>}
      >
        Nada foi cobrado.
      </ScreenState>,
    );

    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    // The state takes the whole screen, so its title is the one of the page.
    expect(html).toMatch(/<h1[^>]*>Sua reserva de 20 minutos terminou<\/h1>/);
    expect(html).toMatch(/<\/h1>.*Nada foi cobrado\..*<a href="#horarios">/);
  });

  it.each([2, 3] as const)('has a title of level %d inside a page with its own title', (level) => {
    const html = renderToStaticMarkup(
      <ScreenState icon={<Hourglass />} title="Seu carrinho está vazio" headingLevel={level}>
        Escolha um arranjo.
      </ScreenState>,
    );

    expect(html).toMatch(new RegExp(`<h${level}[^>]*>Seu carrinho está vazio</h${level}>`));
    expect(html).not.toContain('<h1');
  });
});
