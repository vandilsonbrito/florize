import { formatDate, formatWindow, todayIn } from '../../../../../../lib/date-texts';

/** "seg., 4 de janeiro, das 8h às 12h", in the time zone of the store. */
export function describeWindow(
  { date, startsAt, endsAt }: { date: string; startsAt: string; endsAt: string },
  timeZone: string,
): string {
  const day = date === todayIn(timeZone) ? 'hoje' : formatDate(date);
  return `${day}, das ${formatWindow(startsAt, endsAt)}`;
}
