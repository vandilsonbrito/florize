import { readFile } from 'node:fs/promises';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Logo, type LogoProps } from './logo';

const VARIANTS: LogoProps['variant'][] = ['principal', 'negativo', 'simbolo', 'icone'];

const readBytes = (path: string) => readFile(new URL(path, import.meta.url));
const readOriginal = (variant: string) =>
  readBytes(`../../../../../docs/design/logo/florize-${variant}.svg`);

describe('Logo', () => {
  it.each(VARIANTS)('DSYS-55 shows the unchanged drawing of the version %s', async (variant) => {
    const html = renderToStaticMarkup(<Logo variant={variant} height={48} />);

    expect(html).toContain(`/florize-${variant}.svg"`);
    expect(html).toContain('height="48"');
    const copy = await readBytes(`./florize-${variant}.svg`);
    expect(copy.equals(await readOriginal(variant))).toBe(true);
  });

  it('says Florize to screen readers, unless the page gives another text', () => {
    expect(renderToStaticMarkup(<Logo variant="principal" height={48} />)).toContain(
      'alt="Florize"',
    );
    expect(renderToStaticMarkup(<Logo variant="simbolo" height={48} alt="" />)).toContain('alt=""');
  });

  it('has the same drawing in the icon of the browser tab', async () => {
    const icon = await readBytes('../../app/icon.svg');

    expect(icon.equals(await readOriginal('icone'))).toBe(true);
  });
});
