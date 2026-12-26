'use client';

import { useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { formatCep } from '../../../components/cep-field/cep';
import { Table, type TableProps } from '../../../components/table/table';
import type { ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { formatPrice } from '../../../lib/format-price';
import { AreaSwitch } from './area-switch';
import type { Area } from './areas';
import styles from './areas.module.css';
import { getOverlapMessage } from './overlap-message';

interface Refusal {
  name: string;
  failure: ApiFailure;
}

export function AreasTable({ areas, onSaved }: { areas: Area[]; onSaved(): void }) {
  const [refusal, setRefusal] = useState<Refusal>();

  const columns: TableProps<Area>['columns'] = [
    { id: 'name', header: 'Área', render: (area) => area.name },
    {
      id: 'start',
      header: 'CEP de',
      width: '170px',
      render: (area) => <Cep value={area.cepStart} />,
    },
    { id: 'end', header: 'CEP até', width: '170px', render: (area) => <Cep value={area.cepEnd} /> },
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
      render: (area) => (
        <AreaSwitch
          area={area}
          onChangeStart={() => setRefusal(undefined)}
          onSaved={onSaved}
          onRefusal={(failure) => setRefusal({ name: area.name, failure })}
        />
      ),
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

  return (
    <>
      {refusal && (
        <Alert tone="error" title={`A mudança em ${refusal.name} não foi salva`}>
          {getRefusalMessage(refusal.failure)}
        </Alert>
      )}
      <Table
        label="Áreas de entrega"
        minWidth={720}
        rows={areas}
        getRowKey={(area) => area.id}
        columns={columns}
      />
    </>
  );
}

/** In one line: a long name of an area would break it at the hyphen. */
function Cep({ value }: { value: string }) {
  return <span className={styles.cep}>{formatCep(value)}</span>;
}

function getRefusalMessage(failure: ApiFailure): string {
  if (failure.code === 'AREA_OVERLAP') return getOverlapMessage(failure);
  if (failure.code === 'STORE_INCOMPLETE') {
    return 'Ligue a retirada ou outra área, ou despublique a loja, antes de desligar esta.';
  }
  return getFailureMessage(failure, 'mudar a área');
}
