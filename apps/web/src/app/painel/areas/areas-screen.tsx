'use client';

import { CloudOff, Map, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/button/button';
import { Loading, Skeleton } from '../../../components/loading/loading';
import { ScreenState } from '../../../components/screen-state/screen-state';
import { useList } from '../../../lib/use-list';
import { AREAS_PATH, type Area } from './areas';
import { AreasTable } from './areas-table';
import styles from './areas.module.css';
import { CepTest } from './cep-test';
import { PickupCard } from './pickup-card';

// The head of the table and a few rows, with their heights.
const ROWS = ['40px', '64px', '64px', '64px', '64px'];

export function AreasScreen() {
  const areas = useList<Area>(AREAS_PATH, true);
  // Grows with each saved switch, so that the CEP test asks again.
  const [revision, setRevision] = useState(0);
  const countChange = () => setRevision((count) => count + 1);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Áreas de entrega</h1>
          <p className={styles.subtitle}>Faixas de CEP, com taxa fixa</p>
        </div>
        <Button href="/painel/areas/novo" icon={<Plus />}>
          Nova área
        </Button>
      </header>
      <AreaList {...areas} onSaved={countChange} />
      <div className={styles.cards}>
        <CepTest revision={revision} />
        <PickupCard onSaved={countChange} />
      </div>
    </div>
  );
}

type AreaListProps = ReturnType<typeof useList<Area>> & { onSaved(): void };

function AreaList({ items, hasFailed, reload, onSaved }: AreaListProps) {
  if (hasFailed) {
    return (
      <ScreenState
        icon={<CloudOff />}
        title="Não foi possível carregar as áreas"
        headingLevel={2}
        action={
          <Button icon={<RefreshCw />} onClick={reload}>
            Tentar de novo
          </Button>
        }
      >
        Confira a internet e tente de novo.
      </ScreenState>
    );
  }
  if (!items) {
    return (
      <Loading label="Carregando as áreas">
        {ROWS.map((height, index) => (
          <Skeleton key={index} height={height} />
        ))}
      </Loading>
    );
  }
  if (!items.length) {
    return (
      <ScreenState icon={<Map />} title="Nenhuma área cadastrada" headingLevel={2}>
        As faixas de CEP que a loja atende aparecem aqui.
      </ScreenState>
    );
  }
  return <AreasTable areas={items} onSaved={onSaved} />;
}
