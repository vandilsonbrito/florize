import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { IconButton } from '../../../components/icon-button/icon-button';

const DAY_MS = 24 * 60 * 60 * 1_000;

const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const getDayHref = (date: string) => `/painel/pedidos?data=${date}`;

export function DayNavigation({ date }: { date: string }) {
  return (
    <>
      <IconButton
        bordered
        label="Dia anterior"
        icon={<ChevronLeft />}
        href={getDayHref(addDays(date, -1))}
      />
      {/* Without a date in the address, the page shows today in the time zone of the store. */}
      <Button variant="secondary" href="/painel/pedidos">
        Hoje
      </Button>
      <IconButton
        bordered
        label="Próximo dia"
        icon={<ChevronRight />}
        href={getDayHref(addDays(date, 1))}
      />
    </>
  );
}
