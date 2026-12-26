import { describe, expect, it } from 'vitest';
import { applyDraft, checkDraft, draftOf, removeDays, type WindowDraft } from './window-draft';
import { toRows, toWindows, type WeekWindow } from './week-rows';

const window = (
  weekday: number,
  startsAt: string,
  endsAt: string,
  capacity: number,
): WeekWindow => ({ weekday, startsAt, endsAt, capacity });

const draft = (changes: Partial<WindowDraft> = {}): WindowDraft => ({
  startsAt: '08:00',
  endsAt: '10:00',
  days: ['2'],
  capacity: '6',
  ...changes,
});

/** Tuesday with 6 and wednesday with 4, from 8h to 10h. */
const rows = () => toRows([window(2, '08:00', '10:00', 6), window(3, '08:00', '10:00', 4)]);

describe('the draft of a time', () => {
  it.each([
    ['AGEN-91', { startsAt: '08:30', endsAt: '10:15' }],
    ['AGEN-12', { startsAt: '23:00', endsAt: '23:59' }],
    ['AGEN-13', { capacity: '1' }],
    ['AGEN-13', { capacity: '99' }],
  ])('%s accepts %j', (_, changes) => {
    expect(checkDraft(draft(changes))).toEqual({});
  });

  it.each([
    ['AGEN-12', { endsAt: '08:00' }, { endsAt: 'O fim precisa ser depois do início.' }],
    ['AGEN-12', { endsAt: '07:59' }, { endsAt: 'O fim precisa ser depois do início.' }],
    ['AGEN-89', { endsAt: '00:00' }, { endsAt: 'O fim não pode ser 00:00. Use até 23:59.' }],
    ['AGEN-13', { capacity: '0' }, { capacity: 'Use um número inteiro de 1 a 99.' }],
    ['AGEN-13', { capacity: '100' }, { capacity: 'Use um número inteiro de 1 a 99.' }],
    ['AGEN-13', { capacity: '2,5' }, { capacity: 'Use um número inteiro de 1 a 99.' }],
    ['AGEN-13', { capacity: '' }, { capacity: 'Use um número inteiro de 1 a 99.' }],
    ['AGEN-70', { days: [] }, { days: 'Escolha ao menos um dia.' }],
    [
      'AGEN-67',
      { startsAt: '', endsAt: '' },
      { startsAt: 'Informe o início.', endsAt: 'Informe o fim.' },
    ],
  ])('%s refuses %j', (_, changes, errors) => {
    expect(checkDraft(draft(changes))).toEqual(errors);
  });

  it('AGEN-05 adds the time on each chosen day, keeping the order of start', () => {
    const added = applyDraft(
      rows(),
      draft({ startsAt: '07:00', endsAt: '08:00', days: ['1', '0'] }),
    );

    expect(added.map(({ label }) => label)).toEqual(['7h às 8h', '8h às 10h']);
    expect(toWindows(added).slice(0, 2)).toEqual([
      window(1, '07:00', '08:00', 6),
      window(0, '07:00', '08:00', 6),
    ]);
  });

  it('AGEN-05 joins the days of a time that already exists', () => {
    const added = applyDraft(rows(), draft({ days: ['4'], capacity: '9' }));

    expect(toWindows(added)).toEqual([
      window(2, '08:00', '10:00', 6),
      window(3, '08:00', '10:00', 4),
      window(4, '08:00', '10:00', 9),
    ]);
  });

  it('AGEN-69 starts with the values of the time, and no number when the days differ', () => {
    const [row] = rows();

    expect(draftOf(row!)).toEqual(draft({ days: ['2', '3'], capacity: '' }));
    expect(draftOf(toRows([window(2, '08:00', '10:00', 6)])[0]!)).toEqual(draft());
  });

  it('AGEN-69 keeps the number of each day when it is left empty', () => {
    const [row] = rows();
    const changed = applyDraft(
      rows(),
      draft({ startsAt: '09:00', days: ['2', '3'], capacity: '' }),
      row!,
    );

    expect(toWindows(changed)).toEqual([
      window(2, '09:00', '10:00', 6),
      window(3, '09:00', '10:00', 4),
    ]);
  });

  it('AGEN-69 asks for the number when a new day has none to keep', () => {
    const [row] = rows();

    expect(checkDraft(draft({ days: ['2', '4'], capacity: '' }), row!)).toEqual({
      capacity: 'Use um número inteiro de 1 a 99.',
    });
  });

  it('AGEN-07 takes the time out of some days, and the row goes with the last one', () => {
    const [row] = rows();

    expect(toWindows(removeDays(rows(), row!.id, ['2']))).toEqual([window(3, '08:00', '10:00', 4)]);
    expect(removeDays(rows(), row!.id, ['2', '3'])).toEqual([]);
  });
});
