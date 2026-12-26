import type { PickerDay } from '../../../../components/time-slot-picker/availability';
import { formatWindow } from '../../../../lib/date-texts';

/** A date as `GET /stores/{slug}/availability` gives it. */
export interface AvailableDay {
  date: string;
  /** Closed, without times or with every time blocked. */
  isClosed: boolean;
  windows: {
    id: string;
    startsAt: string;
    endsAt: string;
    vacancies: number;
    isPastLeadTime: boolean;
  }[];
}

// The date is already the one of the store, so no time zone may move it.
const PARTS = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const SHORT_WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

function writeDay(date: string) {
  const at = new Date(`${date}T00:00:00Z`);
  const parts = Object.fromEntries(PARTS.formatToParts(at).map((part) => [part.type, part.value]));
  // "sexta-feira" is said "Sexta".
  const [name = ''] = parts.weekday!.split('-');
  const weekdayName = name.charAt(0).toUpperCase() + name.slice(1);

  return {
    weekday: SHORT_WEEKDAY.format(at),
    dayOfMonth: Number(parts.day),
    month: parts.month!,
    heading: `${weekdayName}, ${parts.day} de ${parts.month}`,
  };
}

export function toPickerDays(days: AvailableDay[]): PickerDay[] {
  return days.map(({ date, isClosed, windows }) => ({
    date,
    isClosed,
    ...writeDay(date),
    slots: windows.map(({ id, startsAt, endsAt, vacancies, isPastLeadTime }) => ({
      id,
      label: formatWindow(startsAt, endsAt),
      vacancies,
      isPastLeadTime,
    })),
  }));
}
