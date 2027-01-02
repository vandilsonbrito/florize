// The date is already the one of the store, so no time zone may move it.
const SHORT = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "2027-01-02" is "sáb., 2 de janeiro". */
export const formatDate = (date: string): string => SHORT.format(new Date(`${date}T00:00:00Z`));

/** "08:00" is "8h", and "08:30" is "8h30". */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)}h${minutes === '00' ? '' : minutes}`;
}

export const formatWindow = (startsAt: string, endsAt: string): string =>
  `${formatTime(startsAt)} às ${formatTime(endsAt)}`;

/** The hour of an instant in the time zone of the store, as "13h32". */
export function formatClock(instant: string, timeZone: string): string {
  const clock = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  });
  return formatTime(clock.format(new Date(instant)));
}

const LONG = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "2027-05-07" is "sexta, 7 de maio". */
export const formatLongDate = (date: string): string =>
  LONG.format(new Date(`${date}T00:00:00Z`)).replace('-feira', '');

/** The date of an instant in the time zone of the store, as "2027-05-07". */
const dateIn = (instant: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(instant);

export const todayIn = (timeZone: string): string => dateIn(new Date(), timeZone);

/** When something happened, in the time zone of the store, as "qui., 6 de maio, 13h15". */
export const formatMoment = (instant: string, timeZone: string): string =>
  `${formatDate(dateIn(new Date(instant), timeZone))}, ${formatClock(instant, timeZone)}`;

/** As `formatMoment`, and "hoje, 9h50" for what happened today. */
export const formatRecentMoment = (instant: string, timeZone: string): string =>
  dateIn(new Date(instant), timeZone) === todayIn(timeZone)
    ? `hoje, ${formatClock(instant, timeZone)}`
    : formatMoment(instant, timeZone);
