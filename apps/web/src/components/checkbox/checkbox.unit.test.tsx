import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RadioGroup } from './checkbox';

describe('RadioGroup', () => {
  it.each([
    ['shows the name of the group', false],
    ['keeps the name of the group for screen readers when it is hidden', true],
  ])('%s', (_, legendHidden) => {
    const html = renderToStaticMarkup(
      <RadioGroup
        legend="Quem vai receber?"
        legendHidden={legendHidden}
        name="recipient"
        options={[{ value: 'self', label: 'Eu mesmo' }]}
        value="self"
        onChange={() => {}}
      />,
    );

    const legend = /<fieldset[^>]*><legend class="([^"]*)">Quem vai receber\?<\/legend>/.exec(html);
    expect(legend).not.toBeNull();
    expect(legend?.[1] === 'visually-hidden').toBe(legendHidden);
  });
});
