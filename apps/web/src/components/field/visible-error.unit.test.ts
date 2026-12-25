import { describe, expect, it } from 'vitest';
import { getVisibleError } from './visible-error';

describe('getVisibleError', () => {
  it.each([
    ['a new error while the person types', { isEditing: true, error: 'new' }, undefined],
    [
      'an error corrected while the person types',
      { isEditing: true, errorWhenEditingStarted: 'old' },
      'old',
    ],
    [
      'an error that changes while the person types',
      { isEditing: true, errorWhenEditingStarted: 'old', error: 'new' },
      'old',
    ],
    [
      'an error when the person leaves',
      { isEditing: false, errorWhenEditingStarted: 'old', error: 'new' },
      'new',
    ],
    [
      'no error when the person leaves a corrected field',
      { isEditing: false, errorWhenEditingStarted: 'old' },
      undefined,
    ],
    ['an error of the server, without focus', { isEditing: false, error: 'server' }, 'server'],
  ])('DSYS-63 decides about %s', (_, input, expected) => {
    expect(getVisibleError(input)).toBe(expected);
  });
});
