import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';

// The palette of `marca-da-loja/spec.md`, by the name that the api keeps.
const PALETTE = [
  ['rose', 'rosa', '#A83F65'],
  ['wine', 'vinho', '#7A1F3D'],
  ['terracotta', 'terracota', '#A8482B'],
  ['mustard', 'mostarda', '#855800'],
  ['leaf', 'folha', '#1F6B4A'],
  ['blue', 'azul', '#2B5C8A'],
  ['lavender', 'lavanda', '#6B4C9A'],
  ['graphite', 'grafite', '#35343C'],
] as const;

const WHITE = [255, 255, 255];

const readFileOfWeb = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');

const toRgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

/** As `color-mix(in srgb, color share, white)`. */
const mixWithWhite = (hex: string, share: number) =>
  toRgb(hex).map((channel) => channel * share + 255 * (1 - share));

/** As in WCAG 2.2. */
function luminance([red, green, blue]: number[]): number {
  const [r, g, b] = [red!, green!, blue!].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(one: number[], other: number[]): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('the colours of the stores', () => {
  let tokens = '';
  let brand = '';

  beforeAll(async () => {
    tokens = await readFileOfWeb('../src/styles/tokens.css');
    brand = await readFileOfWeb('../src/styles/brand.css');
  });

  const readToken = (name: string) => new RegExp(`--${name}: ([^;]+);`).exec(tokens)?.[1];
  const readRule = (selector: string) => {
    const start = brand.indexOf(`${selector} {`);
    return start < 0 ? '' : brand.slice(start, brand.indexOf('}', start));
  };

  it.each(PALETTE)('MARC-16 %s has the colour of the palette', (id, token, hex) => {
    expect(readToken(`loja-${token}`)).toBe(hex);
    const rule = readRule(`[data-brand='${id}']`);
    expect(rule).toContain(`--destaque: var(--loja-${token});`);
    expect(rule).toContain(`--destaque-texto: var(--loja-${token});`);
  });

  it('MARC-16 mixes the light backgrounds from the colour of the store, at 12% and 7%', () => {
    const rule = readRule('[data-brand]');

    expect(rule).toContain(
      '--destaque-fundo: color-mix(in srgb, var(--destaque) 12%, var(--branco));',
    );
    expect(rule).toContain(
      '--destaque-nevoa: color-mix(in srgb, var(--destaque) 7%, var(--branco));',
    );
  });

  it.each(PALETTE)('MARC-16 %s is legible with and as text', (_, __, hex) => {
    const color = toRgb(hex);

    // The white text on the colour and the colour as text on white are the same pair.
    for (const background of [WHITE, mixWithWhite(hex, 0.07), mixWithWhite(hex, 0.12)]) {
      expect(contrast(color, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('MARC-16 keeps the colours of the dashboard and of the sign in', () => {
    expect(readToken('destaque')).toBe('var(--rosa-antigo)');
    expect(readToken('destaque-texto')).toBe('var(--rosa-link)');
    expect(readToken('rosa-antigo')).toBe('#B5486F');
    const selectors = [...brand.matchAll(/^([^\s/*}][^{}]*)\{/gm)].map(([, selector]) => selector);
    expect(selectors.filter((selector) => !selector!.startsWith('[data-brand'))).toEqual([]);
  });

  it('MARC-16 has the same colours in the tokens file of the design', async () => {
    const design = JSON.parse(
      await readFileOfWeb('../../../docs/design/design-system/tokens.json'),
    ) as { color: { tokens: { name: string; value: { claro?: string } }[] } };

    for (const [, token, hex] of PALETTE) {
      const found = design.color.tokens.find(({ name }) => name === `loja-${token}`);
      expect(found?.value.claro).toBe(hex);
    }
  });
});
