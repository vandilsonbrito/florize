import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';

const OPTIONS = [
  { hours: 2, label: '2 horas antes do horário' },
  { hours: 4, label: '4 horas antes do horário' },
  { hours: 24, label: '1 dia antes' },
];

interface LeadTimeProps {
  hours: number;
  /** Without it, the value is only read. */
  onChange?(hours: number): void;
}

const HELP = 'Depois disso, o horário aparece como encerrado na vitrine.';

export function LeadTime({ hours, onChange }: LeadTimeProps) {
  return (
    <Card title="Antecedência mínima">
      {onChange ? (
        <Field
          as="select"
          label="O cliente pode comprar até"
          help={HELP}
          value={hours}
          onChange={(event) => onChange(Number(event.target.value))}
        >
          {OPTIONS.map((option) => (
            <option key={option.hours} value={option.hours}>
              {option.label}
            </option>
          ))}
        </Field>
      ) : (
        <>
          <p>
            O cliente pode comprar até{' '}
            <strong>{OPTIONS.find((option) => option.hours === hours)?.label}</strong>.
          </p>
          <p>{HELP}</p>
        </>
      )}
    </Card>
  );
}
