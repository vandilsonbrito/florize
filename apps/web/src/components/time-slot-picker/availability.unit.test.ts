import { describe, expect, it } from 'vitest';
import {
  findFirstAvailableSlot,
  getDayState,
  getSlotState,
  type PickerDay,
  type PickerSlot,
} from './availability';

function buildSlot(vacancies: number, changes: Partial<PickerSlot> = {}): PickerSlot {
  return {
    id: `slot-${vacancies}`,
    label: '8h às 10h',
    vacancies,
    isPastLeadTime: false,
    ...changes,
  };
}

function buildDay(slots: PickerSlot[], isClosed = false): PickerDay {
  return {
    date: '2027-05-07',
    weekday: 'sex.',
    dayOfMonth: 7,
    month: 'maio',
    heading: 'Sexta, 7 de maio',
    isClosed,
    slots,
  };
}

describe('getSlotState', () => {
  it.each([
    [5, 2, '5 vagas'],
    [2, 2, '2 vagas'],
    [1, 1, '1 vaga'],
  ])('offers %i vacancies to someone who needs %i', (vacancies, quantity, note) => {
    expect(getSlotState(buildSlot(vacancies), quantity)).toEqual({ available: true, note });
  });

  it.each([
    [1, 2, 'Só 1 vaga, você precisa de 2'],
    [2, 3, 'Só 2 vagas, você precisa de 3'],
  ])('DSYS-86 says that %i vacancies are not enough for %i', (vacancies, quantity, note) => {
    expect(getSlotState(buildSlot(vacancies), quantity)).toEqual({ available: false, note });
  });

  it('DSYS-87 says that a slot without vacancies is sold out', () => {
    expect(getSlotState(buildSlot(0), 1)).toEqual({ available: false, note: 'Esgotado' });
  });

  it.each([0, 1, 5])(
    'DSYS-138 refuses a slot past its lead time with %i vacancies',
    (vacancies) => {
      const slot = buildSlot(vacancies, { isPastLeadTime: true });

      expect(getSlotState(slot, 2)).toEqual({ available: false, note: 'Prazo encerrado' });
    },
  );
});

describe('findFirstAvailableSlot', () => {
  it('DSYS-84 finds the first slot with vacancies for the whole cart', () => {
    expect(
      findFirstAvailableSlot(
        [0, 1, 5, 6].map((count) => buildSlot(count)),
        2,
      ),
    ).toBe('slot-5');
  });

  it('DSYS-134 finds nothing when no slot serves the whole cart', () => {
    expect(findFirstAvailableSlot([buildSlot(0), buildSlot(1)], 2)).toBeNull();
    expect(findFirstAvailableSlot([], 1)).toBeNull();
  });
});

describe('getDayState', () => {
  it('offers a day with one slot that serves the whole cart', () => {
    const day = buildDay([buildSlot(0), buildSlot(2)]);

    expect(getDayState(day, 2)).toEqual({ available: true, note: 'Com vaga' });
  });

  it('DSYS-88 says that a day is closed, whatever its slots', () => {
    const closed = { available: false, note: 'Fechado' };

    expect(getDayState(buildDay([], true), 1)).toEqual(closed);
    expect(getDayState(buildDay([buildSlot(5)], true), 1)).toEqual(closed);
  });

  it.each([
    ['there are too few vacancies', [buildSlot(0), buildSlot(1)]],
    ['every slot is past its lead time', [buildSlot(5, { isPastLeadTime: true })]],
    ['there are no slots', []],
  ])('DSYS-137 says that an open day is sold out when %s', (_, slots) => {
    expect(getDayState(buildDay(slots), 2)).toEqual({ available: false, note: 'Esgotado' });
  });
});
