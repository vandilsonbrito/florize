import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findFixedColours, findFixedValues, readScale } from './fixed-values';

const SOURCE = fileURLToPath(new URL('../src/', import.meta.url));
const TOKENS = 'styles/tokens.css';

const readSource = (path: string) => readFile(`${SOURCE}${path}`, 'utf8');
const scale = readScale(await readSource(TOKENS));
// Every file counts, the ones of the future included: there is no list to update.
const sources = await readdir(SOURCE, { recursive: true });
const files = sources.filter((path) => path.endsWith('.css') && path !== TOKENS);
const components = sources.filter((path) => /^components\/.*(?<!\.test)\.tsx$/.test(path));

describe('styles', () => {
  it('DSYS-51 reads the scale from the tokens and finds the files', () => {
    expect(scale).toEqual({
      spaces: [4, 8, 12, 16, 20, 24, 32, 48, 64, 96],
      radii: [4, 6, 13, 20],
    });
    expect(files).toContain('styles/base.css');
  });

  it.each(files)(
    'DSYS-51 takes colours, spaces, radii and font from the tokens: %s',
    async (path) => {
      expect(findFixedValues(await readSource(path), scale)).toEqual([]);
    },
  );

  it.each([
    'color: #B5486F',
    'color: #fff',
    'border: 1px solid #E3E3E8',
    'background: white',
    'fill: Red',
    'color: var(--tinta, black)',
    'background: rgb(181 72 111 / 50%)',
    'outline-color: oklch(60% 0.1 0)',
    'background: linear-gradient(var(--branco), pink)',
    'background: color-mix(in srgb, #000 40%, transparent)',
    '--highlight: #B5486F',
    'padding: 8px',
    'padding: 10px 12px',
    'margin: 0 auto 1rem',
    'margin-top: -4px',
    'gap: 16px 0',
    'row-gap: 24px',
    'right: 8px',
    'width: 10px; padding-left: calc(100% - 32px)',
    'border-radius: 4px',
    'border-top-left-radius: 6px',
    'font-family: "DM Sans", sans-serif',
    'font: 600 15px/1.2 sans-serif',
    'padding: 8px !important',
  ])('DSYS-51 refuses %s', (declaration) => {
    const last = declaration.split('; ').at(-1);

    expect(findFixedValues(`.a:hover { ${declaration}; }`, scale)).toEqual([last]);
    // Minified, inside a rule, and without the last semicolon.
    expect(findFixedValues(`@media print{.a{${declaration}}}`, scale)).toEqual([last]);
  });

  it.each([
    'color: var(--tinta)',
    'color: inherit',
    'fill: none; stroke: currentColor',
    'border: 1px solid transparent',
    'background: color-mix(in srgb, var(--tinta) 40%, transparent)',
    // The approved design uses these sizes, which have no token.
    'padding: 10px 14px; gap: 6px; margin: 18px 22px 28px',
    'border-radius: 9px 50%',
    'padding: var(--espaco-8) var(--espaco-16)',
    'margin: calc(var(--espaco-8) * -1)',
    'padding: 0; margin: 0 auto',
    'border-radius: var(--raio-controle)',
    // Neither a space nor a radius, even with a number of the scale.
    'width: 48px; min-height: 44px; border: 4px solid; font-size: 16px',
    'font-family: var(--font-sans)',
    'font-family: inherit; font: inherit',
    'font: 600 15px/1.2 var(--font-sans)',
    'content: "red #fff"',
    'grid-area: tan; animation: snow 1s',
    'width: calc(100px * tan(45deg))',
  ])('DSYS-51 accepts %s', (declarations) => {
    expect(findFixedValues(`.red:hover { ${declarations}; }`, scale)).toEqual([]);
  });

  it('DSYS-51 finds the code of the components', () => {
    expect(components).toContain('components/button/button.tsx');
  });

  it.each(components)('DSYS-51 takes the colours from the tokens: %s', async (path) => {
    expect(findFixedColours(await readSource(path))).toEqual([]);
  });

  it.each([
    ["<b style={{ color: '#B5486F' }} />", '#B5486F'],
    ['<path fill="#fff" />', '#fff'],
    ["<b style={{ background: 'white' }} />", 'white'],
    ['<path stroke="rgb(181 72 111)" />', 'rgb('],
  ])('DSYS-51 refuses %s in a component', (code, colour) => {
    expect(findFixedColours(code)).toEqual([colour]);
  });

  it('DSYS-51 accepts tokens, and colours in the comments of a component', () => {
    const code = `/* white */ <path fill="currentColor" style={{ color: 'var(--tinta)' }} /> // red`;

    expect(findFixedColours(code)).toEqual([]);
  });

  it('DSYS-51 ignores what is in a comment', () => {
    expect(findFixedValues('.a { /* color: red; */ color: var(--tinta); }', scale)).toEqual([]);
  });
});
