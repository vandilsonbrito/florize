import { ArrowLeft, Trash2 } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { IconButton } from './icon-button';

describe('IconButton', () => {
  it('DSYS-119 has the action and the target as its accessible name', () => {
    const html = renderToStaticMarkup(<IconButton label="Remover Cravos rosa" icon={<Trash2 />} />);

    expect(html).toMatch(/^<button type="button" [^>]*aria-label="Remover Cravos rosa"/);
    // The drawing has nothing to say to a screen reader.
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
  });

  it('DSYS-119 keeps the accessible name when it is a link', () => {
    const html = renderToStaticMarkup(
      <IconButton label="Voltar para a loja" icon={<ArrowLeft />} href="/casa-jacinta" />,
    );

    expect(html).toMatch(/^<a [^>]*aria-label="Voltar para a loja"/);
    expect(html).toContain('href="/casa-jacinta"');
  });

  it('DSYS-119 does not compile without the name', () => {
    // @ts-expect-error -- `pnpm typecheck` fails here if `label` becomes optional.
    const html = renderToStaticMarkup(<IconButton icon={<Trash2 />} />);

    expect(html).not.toContain('aria-label');
  });

  it('can be shown as unavailable without losing the focus', () => {
    const html = renderToStaticMarkup(
      <IconButton label="Página anterior" icon={<ArrowLeft />} aria-disabled />,
    );

    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/ disabled/);
  });
});
