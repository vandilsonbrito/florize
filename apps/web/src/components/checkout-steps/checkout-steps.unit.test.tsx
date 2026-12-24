import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CheckoutSteps } from './checkout-steps';
import styles from './checkout-steps.module.css';

describe('CheckoutSteps', () => {
  it.each([1, 2, 3] as const)('DSYS-124 tells screen readers the current step: %i', (current) => {
    const html = renderToStaticMarkup(<CheckoutSteps current={current} />);

    expect(html).toMatch(new RegExp(`^<div [^>]*role="img" aria-label="Etapa ${current} de 3"`));
    expect(html.match(/<span/g)).toHaveLength(3);
    expect(html.split(`class="${styles.reached}"`)).toHaveLength(current + 1);
  });
});
