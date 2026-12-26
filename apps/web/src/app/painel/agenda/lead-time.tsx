import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';

const OPTIONS = [
  { hours: 2, label: '2 horas antes do horário' },
  { hours: 4, label: '4 horas antes do horário' },
  { hours: 24, label: '1 dia antes' },
];

interface LeadTimeProps {
  hours: number;
  onChange(hours: number): void;
}

export function LeadTime({ hours, onChange }: LeadTimeProps) {
  return (
    <Card title="Antecedência mínima">
      <Field
        as="select"
        label="O cliente pode comprar até"
        help="Depois disso, o horário aparece como encerrado na vitrine."
        value={hours}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {OPTIONS.map((option) => (
          <option key={option.hours} value={option.hours}>
            {option.label}
          </option>
        ))}
      </Field>
    </Card>
  );
}
