import { describe, expect, it } from 'vitest';
import { findCapacityConflicts, type ScheduleCell } from './find-capacity-conflicts';

const findInCell = (cell: ScheduleCell | null) =>
  findCapacityConflicts([{ id: '10-12', label: '10h às 12h', cells: { friday: cell } }]);

describe('findCapacityConflicts', () => {
  it('DSYS-123 finds a capacity below the reserved ones', () => {
    expect(findInCell({ capacity: '5', reserved: 7 })).toEqual([
      { rowId: '10-12', columnId: 'friday', capacity: 5, reserved: 7 },
    ]);
    expect(findInCell({ capacity: '0', reserved: 1 })).toHaveLength(1);
  });

  it.each<[string, ScheduleCell | null]>([
    ['as many as the reserved ones', { capacity: '7', reserved: 7 }],
    ['more than the reserved ones', { capacity: '10', reserved: 7 }],
    ['an empty field, which is invalid but not below', { capacity: '', reserved: 7 }],
    ['no reserved ones given', { capacity: '5' }],
    ['a closed time', null],
  ])('DSYS-123 finds nothing with %s', (_, cell) => {
    expect(findInCell(cell)).toEqual([]);
  });

  it('DSYS-123 finds the conflicts of every row and column', () => {
    const conflicts = findCapacityConflicts([
      {
        id: '8-10',
        label: '8h às 10h',
        cells: { friday: { capacity: '1', reserved: 2 }, saturday: { capacity: '3', reserved: 3 } },
      },
      {
        id: '10-12',
        label: '10h às 12h',
        cells: { friday: null, saturday: { capacity: '4', reserved: 9 } },
      },
    ]);

    expect(conflicts).toEqual([
      { rowId: '8-10', columnId: 'friday', capacity: 1, reserved: 2 },
      { rowId: '10-12', columnId: 'saturday', capacity: 4, reserved: 9 },
    ]);
  });
});
