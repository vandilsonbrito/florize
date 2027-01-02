import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArrangementList, type Arrangement } from './arrangement-list';

const TULIPS: Arrangement = {
  id: 'tulips',
  name: 'Tulipas',
  quantity: 1,
  photoUrl: 'https://photos.test/tulips.jpg',
};

const render = (item: Partial<Arrangement> = {}) =>
  renderToStaticMarkup(<ArrangementList items={[{ ...TULIPS, ...item }]} />).replaceAll(
    '\u00a0',
    ' ',
  );
const textOf = (html: string) => html.replace(/<[^>]+>/g, '|');

describe('the arrangements of a summary', () => {
  it('MARC-53 writes the quantity beside the name and multiplies the price by it', () => {
    const text = textOf(render({ quantity: 2, unitPriceCents: 12990 }));

    expect(text.replaceAll('|', '')).toContain('2 × Tulipas');
    expect(text).toContain('R$ 259,80');
  });

  it('MARC-53 leaves the quantity out of a single unit', () => {
    const text = textOf(render({ unitPriceCents: 12990 }));

    expect(text).not.toContain('×');
    expect(text).toContain('R$ 129,90');
  });

  it('shows no price without one', () => {
    expect(textOf(render())).not.toContain('R$');
  });

  it('shows the line of detail only when there is one', () => {
    expect(textOf(render({ detail: 'Com cartão para Helena' }))).toContain(
      'Com cartão para Helena',
    );
    expect(textOf(render())).not.toContain('cartão');
  });

  it('MARC-54 keeps the name, the price and a blank space without a photo', () => {
    const html = render({ photoUrl: null, unitPriceCents: 12990 });

    expect(html).not.toContain('<img');
    expect(html).toMatch(/<span class="[^"]*" aria-hidden="true"><\/span>/);
    expect(textOf(html)).toContain('Tulipas');
    expect(textOf(html)).toContain('R$ 129,90');
  });
});
