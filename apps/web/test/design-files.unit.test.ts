import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';

// The image of the web is built without `docs/`, so the web keeps copies. They must not drift.
const readDesign = (path: string) =>
  readFile(new URL(`../../../docs/design/${path}`, import.meta.url));
const readWeb = (path: string) => readFile(new URL(`../src/${path}`, import.meta.url));

it('DSYS-50 has the same names and values as the tokens of the design', async () => {
  const tokens = await readWeb('styles/tokens.css');

  expect(tokens.toString()).toBe((await readDesign('design-system/tokens.css')).toString());
});

it.each(['DMSans-Variable.woff2', 'OFL-DM-Sans.txt'])(
  'has the same font file as the design: %s',
  async (file) => {
    const copy = await readWeb(`styles/fonts/${file}`);

    expect(copy.equals(await readDesign(`design-system/fonts/${file}`))).toBe(true);
  },
);
