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
