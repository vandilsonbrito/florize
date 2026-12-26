'use client';

import { RefreshCw, Settings } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { Loading, Skeleton } from '../../../components/loading/loading';
import { Switch } from '../../../components/switch/switch';
import type { ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import styles from './areas.module.css';
import { PICKUP_PATH, usePickup, type Pickup } from './use-pickup';
import { useSavedSwitch } from './use-saved-switch';

const SETTINGS_PATH = '/painel/configuracoes';

export function PickupCard({ onSaved }: { onSaved(): void }) {
  return (
    <Card title="Retirada na loja">
      <PickupContent {...usePickup()} onSaved={onSaved} />
    </Card>
  );
}

type PickupContentProps = ReturnType<typeof usePickup> & { onSaved(): void };

function PickupContent({ pickup, hasFailed, reload, onSaved }: PickupContentProps) {
  if (hasFailed) {
    return (
      <Alert
        tone="error"
        title="Não foi possível carregar a retirada"
        actions={
          <Button variant="secondary" icon={<RefreshCw />} onClick={reload}>
            Tentar de novo
          </Button>
        }
      >
        Confira a internet e tente de novo.
      </Alert>
    );
  }
  if (!pickup) {
    return (
      <Loading label="Carregando a retirada">
        <Skeleton height="44px" />
      </Loading>
    );
  }
  return <PickupSettings pickup={pickup} onSaved={onSaved} />;
}

interface Refusal {
  failure: ApiFailure;
  wasTurningOn: boolean;
}

function PickupSettings({ pickup, onSaved }: { pickup: Pickup; onSaved(): void }) {
  const [refusal, setRefusal] = useState<Refusal>();
  const { isOn, change } = useSavedSwitch({
    isInitiallyOn: pickup.isEnabled,
    path: PICKUP_PATH,
    toBody: (isEnabled) => ({ isEnabled }),
    onChangeStart: () => setRefusal(undefined),
    onSaved,
    onRefusal: (failure, wasTurningOn) => setRefusal({ failure, wasTurningOn }),
  });

  return (
    <div className={styles.pickup}>
      {refusal && <PickupRefusal {...refusal} />}
      <div className={styles.pickupRow}>
        <span>{pickup.address ?? 'Sem endereço de retirada'}</span>
        <Switch label="Retirada na loja" checked={isOn} onChange={change} />
      </div>
      {!pickup.address && (
        <p className={styles.note}>
          Falta o endereço de retirada. Sem ele, a retirada não conta como forma de entrega.{' '}
          <Link href={SETTINGS_PATH}>Cadastrar em Configurações</Link>
        </p>
      )}
      <p className={styles.note}>Com a retirada ligada, o endereço aparece na página da loja.</p>
    </div>
  );
}

function PickupRefusal({ failure, wasTurningOn }: Refusal) {
  const lacksWay = failure.code === 'STORE_INCOMPLETE';
  return (
    <Alert
      tone="error"
      title="A mudança na retirada não foi salva"
      actions={
        lacksWay &&
        wasTurningOn && (
          <Button variant="secondary" icon={<Settings />} href={SETTINGS_PATH}>
            Ir para Configurações
          </Button>
        )
      }
    >
      {getRefusalMessage(failure, wasTurningOn)}
    </Alert>
  );
}

function getRefusalMessage(failure: ApiFailure, wasTurningOn: boolean): string {
  if (failure.code !== 'STORE_INCOMPLETE') return getFailureMessage(failure, 'mudar a retirada');
  if (wasTurningOn) return 'Falta o endereço de retirada. Informe e salve um em Configurações.';
  return 'Ligue uma área de entrega ou despublique a loja antes de desligar a retirada.';
}
