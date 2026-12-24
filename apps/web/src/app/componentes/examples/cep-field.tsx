'use client';

import { useState } from 'react';
import { CepField, type CepFieldProps } from '../../../components/cep-field/cep-field';
import { Field } from '../../../components/field/field';
import styles from './cep-field.module.css';

const OUT_OF_AREA = 'Não atendemos esta região. Confira o CEP ou escolha retirar na loja.';

/** In the store, the api gives this answer. */
function findResult(cep: string): CepFieldProps['result'] {
  if (!cep.startsWith('804')) return { tone: 'error', message: OUT_OF_AREA };
  return {
    tone: 'success',
    message: 'Batel, Curitiba. Entrega por R$\u00a018,00.',
  };
}

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  const [cep, setCep] = useState('80420000');
  const [result, setResult] = useState(findResult('80420000'));

  return (
    <>
      <CepField
        label="CEP de quem vai receber"
        size="large"
        value={cep}
        onChange={(digits) => {
          setCep(digits);
          setResult(undefined);
        }}
        onComplete={(completed) => setResult(findResult(completed))}
        result={result}
      />
      <h3 className={styles.title}>CEP fora da área</h3>
      <Field label="CEP" defaultValue="81900-000" error={OUT_OF_AREA} />
    </>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [cep, setCep] = useState('');
  const [result, setResult] = useState<CepFieldProps['result']>();
  const [lookups, setLookups] = useState(0);

  return (
    <>
      <CepField
        label="CEP de quem vai receber"
        value={cep}
        onChange={(digits) => {
          setCep(digits);
          setResult(undefined);
        }}
        onComplete={(completed) => {
          setLookups((previous) => previous + 1);
          setResult(findResult(completed));
        }}
        result={result}
      />
      <span>{`Consultado ${lookups} ${lookups === 1 ? 'vez' : 'vezes'}`}</span>
    </>
  );
}
