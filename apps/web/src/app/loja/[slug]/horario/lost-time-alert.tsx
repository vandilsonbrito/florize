import { Alert } from '../../../../components/alert/alert';
import { formatDate, formatWindow } from '../../../../lib/date-texts';
import type { LostTime } from '../../../../lib/lost-time';
import type { Availability } from './use-availability';

const TITLES = {
  preenchido: 'Este horário acabou de ser preenchido',
  indisponivel: 'Este horário não está mais disponível',
  pagamento: 'O pagamento não abriu',
};

/** The next time, with its day when it is not the one of the lost time. */
function describeNext({ after }: LostTime, next: Availability['firstAvailable']): string {
  if (!after || !next) return '';

  const day = next.date === after.slice(0, 10) ? '' : ` ${formatDate(next.date)},`;
  return ` Já marcamos o próximo com vaga,${day} das ${formatWindow(next.startsAt, next.endsAt)}.`;
}

export function LostTimeAlert({
  lost,
  next,
}: {
  lost: LostTime;
  next: Availability['firstAvailable'];
}) {
  return (
    <Alert tone="error" title={TITLES[lost.reason]}>
      {lost.reason === 'pagamento'
        ? 'Nada foi cobrado. Seu carrinho e os dados estão salvos. Escolha o horário de novo.'
        : `Escolha outro; seu carrinho está salvo.${describeNext(lost, next)}`}
    </Alert>
  );
}
