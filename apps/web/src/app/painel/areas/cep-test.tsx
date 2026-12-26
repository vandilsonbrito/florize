'use client';

import { RefreshCw } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import { CepField, type CepFieldProps } from '../../../components/cep-field/cep-field';
import { formatPrice } from '../../../lib/format-price';
import styles from './areas.module.css';
import { useCepTest, type DeliveryAnswer } from './use-cep-test';

export function CepTest({ revision }: { revision: number }) {
  const { value, answer, hasFailed, change, test, retry } = useCepTest(revision);

  return (
    <Card title="Testar um CEP">
      <div className={styles.cepTest}>
        <CepField
          label="CEP"
          value={value}
          onChange={change}
          onComplete={test}
          result={getResult(answer, hasFailed)}
        />
        {hasFailed && (
          <Button variant="secondary" icon={<RefreshCw />} onClick={retry}>
            Tentar de novo
          </Button>
        )}
      </div>
    </Card>
  );
}

function getResult(
  answer: DeliveryAnswer | undefined,
  hasFailed: boolean,
): CepFieldProps['result'] {
  // A failure says nothing about the region.
  if (hasFailed) return { tone: 'error', message: 'Não foi possível testar o CEP.' };
  if (!answer) return undefined;
  if (answer.isServed) {
    const fee = formatPrice(answer.feeCents!);
    return { tone: 'success', message: `Atendemos: área ${answer.areaName}, com taxa de ${fee}.` };
  }
  const pickup = answer.isPickupOffered ? ' O cliente verá a opção de retirar na loja.' : '';
  return { tone: 'error', message: `Não atendemos esta região.${pickup}` };
}
