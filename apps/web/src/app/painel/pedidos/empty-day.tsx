import { CalendarCheck } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Loading } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { useAnswer } from '../../../lib/use-answer';
import { getDayPath, type Day } from '../agenda/schedule';
import { countFreeVacancies } from './free-vacancies';

export function EmptyDay({ date, title }: { date: string; title: string }) {
  const day = useAnswer<Day>(getDayPath(date));
  // Only the sentence about vacancies needs the agenda: without it, the screen goes on.
  if (!day.data && !day.hasFailed) return <Loading label="Carregando pedidos" />;

  const free = day.data ? countFreeVacancies(day.data) : 0;
  return (
    <ScreenState
      icon={<CalendarCheck />}
      title={`Nenhum pedido para ${title}`}
      headingLevel={2}
      action={
        <Button href={`/painel/agenda?data=${date}`} variant="secondary">
          Ver agenda
        </Button>
      }
    >
      {free === 1 && 'Há 1 vaga aberta neste dia. '}
      {free > 1 && `Há ${free} vagas abertas neste dia. `}
      Os pedidos aparecem aqui assim que são feitos.
    </ScreenState>
  );
}
