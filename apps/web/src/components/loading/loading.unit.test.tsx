import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Loading, Skeleton } from './loading';

describe('Loading', () => {
  it('says what is loading, before the shape of the content', () => {
    const html = renderToStaticMarkup(
      <Loading label="Carregando pedidos">
        <Skeleton width="90%" height="18px" />
      </Loading>,
    );

    expect(html).toMatch(/^<div role="status"/);
    expect(html.replace(/<[^>]*>/g, '')).toBe('Carregando pedidos');
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
    expect(html).toMatch(/Carregando pedidos.*style="width:90%;height:18px"/);
  });

  it('has blocks with the shape of a photo', () => {
    expect(renderToStaticMarkup(<Skeleton aspectRatio="4 / 5" />)).toContain(
      'style="aspect-ratio:4 / 5"',
    );
  });
});
