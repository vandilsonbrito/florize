import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CapacityIndicator } from './capacity-indicator';
import styles from './capacity-indicator.module.css';

function render(occupied: number, total: number) {
  const html = renderToStaticMarkup(<CapacityIndicator occupied={occupied} total={total} />);
  return {
    html,
    text: html.replace(/<[^>]*>/g, ''),
    petals: html.match(/<svg/g)?.length ?? 0,
    fullPetals: html.split(`class="${styles.full}"`).length - 1,
  };
}

describe('CapacityIndicator', () => {
  it.each([
    [0, 10, 'Livre'],
    [7, 10, '7 de 10 vagas ocupadas'],
    [12, 12, 'Esgotado, 12 de 12'],
  ])('DSYS-90 shows a petal for each vacancy, full when taken: %i of %i', (taken, total, text) => {
    const indicator = render(taken, total);

    expect(indicator.petals).toBe(total);
    expect(indicator.fullPetals).toBe(taken);
    expect(indicator.text).toBe(text);
    // The text already says it: a screen reader would read the same thing twice.
    expect(indicator.html).toMatch(/<span [^>]*aria-hidden="true"[^>]*><svg/);
  });

  it('DSYS-91 shows only the text above 12 vacancies', () => {
    const indicator = render(7, 13);

    expect(indicator.petals).toBe(0);
    expect(indicator.text).toBe('7 de 13 vagas ocupadas');
  });
});
