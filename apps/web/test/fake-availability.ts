/** The availability route of the fake api, as in `escolha-de-horario/design.md`. */
import type { AvailableDay } from '../src/app/loja/[slug]/horario/to-picker-days';

export const TODAY = '2027-05-06';

export const fakeWindow = (startsAt: string, endsAt: string, vacancies: number) => ({
  id: `window-${startsAt.replace(':', '')}`,
  startsAt,
  endsAt,
  vacancies,
  isPastLeadTime: false,
});

const WINDOWS = [
  fakeWindow('08:00', '10:00', 0),
  fakeWindow('10:00', '12:00', 5),
  fakeWindow('14:00', '16:00', 5),
  fakeWindow('16:00', '18:00', 1),
];

const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** From today to a limit of 30 days, as the capture draws them: a sold out sunday and a closed monday. */
export function fakeDays(): AvailableDay[] {
  return Array.from({ length: 31 }, (_, index) => {
    const date = addDays(TODAY, index);
    if (date === '2027-05-10') return { date, isClosed: true, windows: [] };
    const isSoldOut = date === '2027-05-09';
    const windows = WINDOWS.map((item) => (isSoldOut ? { ...item, vacancies: 0 } : { ...item }));
    return { date, isClosed: false, windows };
  });
}

/** `after`, as "2027-05-07T10:00", leaves out the times until that one. */
function findFirst(days: AvailableDay[], quantity: number, after: string) {
  for (const { date, windows } of days) {
    const found = windows.find(
      (item) =>
        `${date}T${item.startsAt}` > after && !item.isPastLeadTime && item.vacancies >= quantity,
    );
    if (found) {
      const { id, startsAt, endsAt } = found;
      return { date, windowId: id, startsAt, endsAt };
    }
  }
  return null;
}

export function answerAvailability(days: AvailableDay[], query: URLSearchParams) {
  const quantity = Number(query.get('quantity'));
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    return { status: 422, body: { code: 'VALIDATION_FAILED', message: 'Invalid quantity' } };
  }

  const firstAvailable = findFirst(days, quantity, query.get('after') ?? '');
  const date = query.get('date') ?? firstAvailable?.date ?? days[0]!.date;
  const found = days.findIndex((day) => day.date >= date);
  const index = found < 0 ? days.length - 1 : found;
  // Groups of 7, counted from today.
  const start = index - (index % 7);
  const body = {
    today: days[0]!.date,
    days: days.slice(start, start + 7),
    previousDate: days[start - 7]?.date ?? null,
    nextDate: days[start + 7]?.date ?? null,
    firstAvailable,
  };
  return { status: 200, body };
}
