import { StatusBadge } from '../../../components/status-badge/status-badge';
import { Table } from '../../../components/table/table';
import type { OrderStatus } from '../../../lib/order-types';

const AREAS = [
  { name: 'Batel', cep: '80420 a 80440', fee: 'R$\u00a018,00' },
  { name: 'Centro', cep: '80010 a 80060', fee: 'R$\u00a015,00' },
];

const ORDERS: { id: string; time: string; product: string; status: OrderStatus }[] = [
  { id: '1036', time: '8h às 10h', product: 'Buquê de astromélias', status: 'ready' },
  { id: '1042', time: '10h às 12h', product: 'Zínias do campo', status: 'confirmed' },
];

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <Table
      label="Exemplo de tabela"
      columns={[
        { id: 'name', header: 'Área', width: '40%', render: (area) => area.name },
        { id: 'cep', header: 'CEP', width: '36%', render: (area) => area.cep },
        { id: 'fee', header: 'Taxa', align: 'end', width: '24%', render: (area) => area.fee },
      ]}
      rows={AREAS}
      getRowKey={(area) => area.name}
      minWidth={380}
    />
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <Table
      label="Pedidos do dia"
      columns={[
        { id: 'id', header: 'Pedido', render: (order) => order.id },
        { id: 'time', header: 'Horário', render: (order) => order.time },
        { id: 'product', header: 'Arranjo', render: (order) => order.product },
        {
          id: 'status',
          header: 'Situação',
          render: (order) => <StatusBadge status={order.status} />,
        },
      ]}
      rows={ORDERS}
      getRowKey={(order) => order.id}
      minWidth={520}
    />
  );
}
