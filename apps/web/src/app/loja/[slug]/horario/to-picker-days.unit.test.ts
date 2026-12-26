import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSlotState, getDayState } from '../../../../components/time-slot-picker/availability';
import { toPickerDays, type AvailableDay } from './to-picker-days';

const slot = (changes: object = {}) => ({
  id: 'w1',
  startsAt: '10:00',
  endsAt: '12:00',
  vacancies: 5,
  isPastLeadTime: false,
  ...changes,
});
const day = (changes: Partial<AvailableDay> = {}): AvailableDay => ({
  date: '2027-05-07',
  isClosed: false,
  windows: [slot()],
  ...changes,
});
const convert = (changes: Partial<AvailableDay> = {}) => toPickerDays([day(changes)])[0]!;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('toPickerDays', () => {
  it.each(['Pacific/Kiritimati', 'America/Sao_Paulo', 'Pacific/Pago_Pago'])(
    'HORA-49 writes the date of the store on a device in %s',
    async (timezone) => {
      vi.stubEnv('TZ', timezone);
      vi.resetModules();
      const fresh = await import('./to-picker-days');

      expect(fresh.toPickerDays([day()])[0]).toMatchObject({
        date: '2027-05-07',
        weekday: 'sex.',
        dayOfMonth: 7,
        month: 'maio',
        heading: 'Sexta, 7 de maio',
      });
    },
  );

  it.each([
    ['2027-05-08', 'sáb.', 'Sábado, 8 de maio'],
    ['2027-05-09', 'dom.', 'Domingo, 9 de maio'],
    ['2027-05-10', 'seg.', 'Segunda, 10 de maio'],
    ['2027-03-01', 'seg.', 'Segunda, 1 de março'],
  ])('HORA-14 writes %s as %s', (date, weekday, heading) => {
    expect(convert({ date })).toMatchObject({ weekday, heading });
  });

  it('HORA-72 tells the picker which day is closed', () => {
    expect(convert({ isClosed: true, windows: [] })).toMatchObject({ isClosed: true, slots: [] });
    expect(getDayState(convert({ isClosed: true, windows: [] }), 1).note).toBe('Fechado');
    expect(convert().isClosed).toBe(false);
  });

  it('HORA-73 gives the picker the hours, the vacancies and the lead time of each slot', () => {
    const windows = [
      slot({ id: 'a', startsAt: '08:00', endsAt: '10:30', vacancies: 3 }),
      slot({ id: 'b', isPastLeadTime: true }),
    ];

    expect(convert({ windows }).slots).toEqual([
      { id: 'a', label: '8h às 10h30', vacancies: 3, isPastLeadTime: false },
      { id: 'b', label: '10h às 12h', vacancies: 5, isPastLeadTime: true },
    ]);
  });

  it.each([
    ['HORA-05', 2, 3, 'Só 2 vagas, você precisa de 3'],
    ['HORA-06', 0, 1, 'Esgotado'],
    ['HORA-50', 1, 1, '1 vaga'],
    ['HORA-61', 5, 1, 'Prazo encerrado'],
  ])('%s says what %i vacancies mean for %i arrangements', (id, vacancies, quantity, note) => {
    const isPastLeadTime = id === 'HORA-61';
    const [converted] = convert({ windows: [slot({ vacancies, isPastLeadTime })] }).slots;

    expect(getSlotState(converted!, quantity).note).toBe(note);
  });
});
