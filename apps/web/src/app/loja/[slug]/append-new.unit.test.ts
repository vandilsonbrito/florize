import { expect, test } from 'vitest';
import { appendNew } from './append-new';

test('VITR-58 appends only what is not on the screen yet', () => {
  const shown = [{ id: 'a' }, { id: 'b' }];

  expect(appendNew(shown, [{ id: 'b' }, { id: 'c' }])).toEqual([
    { id: 'a' },
    { id: 'b' },
    { id: 'c' },
  ]);
});
