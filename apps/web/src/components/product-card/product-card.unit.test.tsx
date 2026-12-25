import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProductCard } from './product-card';

describe('ProductCard', () => {
  it('is one link named by the product and its price', () => {
    const html = renderToStaticMarkup(
      <ProductCard
        href="/flora-bela/produtos/zinias"
        name="Zínias do campo"
        price="R$ 119,00"
        photo={{ src: '/zinias.jpg' }}
      />,
    );

    expect(html).toMatch(/<a [^>]*href="\/flora-bela\/produtos\/zinias".*<\/a>$/);
    expect(html.replace(/<[^>]*>/g, '')).toBe('Zínias do campo R$ 119,00');
    // The name is already in the text: a screen reader would read it twice.
    expect(html).toMatch(/<img [^>]*src="\/zinias.jpg" alt=""/);
  });
});
