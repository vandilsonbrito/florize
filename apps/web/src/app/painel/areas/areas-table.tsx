import { Button } from '../../../components/button/button';
import { formatCep } from '../../../components/cep-field/cep';
import { Table, type TableProps } from '../../../components/table/table';
import { formatPrice } from '../../../lib/format-price';
import type { Area } from './areas';

const COLUMNS: TableProps<Area>['columns'] = [
  { id: 'name', header: 'Área', render: (area) => area.name },
  { id: 'start', header: 'CEP de', width: '170px', render: (area) => formatCep(area.cepStart) },
  { id: 'end', header: 'CEP até', width: '170px', render: (area) => formatCep(area.cepEnd) },
  {
    id: 'fee',
    header: 'Taxa',
    align: 'end',
    width: '140px',
    render: (area) => formatPrice(area.feeCents),
  },
  {
    id: 'state',
    header: 'Situação',
    width: '160px',
    render: (area) => (area.isActive ? 'Ligado' : 'Desligado'),
  },
  {
    id: 'action',
    header: '',
    align: 'end',
    width: '100px',
    render: ({ id, name }) => (
      <Button href={`/painel/areas/${id}`} variant="secondary" aria-label={`Editar ${name}`}>
        Editar
      </Button>
    ),
  },
];

export function AreasTable({ areas }: { areas: Area[] }) {
  return (
    <Table
      label="Áreas de entrega"
      minWidth={720}
      rows={areas}
      getRowKey={(area) => area.id}
      columns={COLUMNS}
    />
  );
}
