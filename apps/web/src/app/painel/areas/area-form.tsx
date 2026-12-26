'use client';

import { useRouter } from 'next/navigation';
import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { CepField } from '../../../components/cep-field/cep-field';
import { Field } from '../../../components/field/field';
import type { ApiFailure } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import { useIsReady } from '../../../lib/use-is-ready';
import type { Area } from './areas';
import styles from './areas.module.css';
import { getOverlapMessage } from './overlap-message';
import { useSaveArea } from './use-save-area';

/** Creates an area or, when one is given, edits it. */
export function AreaForm({ area }: { area?: Area }) {
  const { form, typed, change, submit, isSaving, errors, failure } = useSaveArea(area);

  return (
    <form ref={form} method="post" noValidate className={styles.page} onSubmit={submit}>
      <FormHeader area={area} isSaving={isSaving} />
      {failure && <SaveFailure failure={failure} />}
      <div className={styles.fields}>
        <Field
          label="Nome da área"
          value={typed.name}
          onChange={(event) => change('name', event.target.value)}
          error={errors.name}
        />
        <div className={styles.range}>
          <CepInput
            label="CEP inicial"
            value={typed.cepStart}
            onChange={(value) => change('cepStart', value)}
            error={errors.cepStart}
          />
          <CepInput
            label="CEP final"
            value={typed.cepEnd}
            onChange={(value) => change('cepEnd', value)}
            error={errors.cepEnd}
          />
        </div>
        <Field
          label="Taxa"
          help="Em reais. Use 0,00 para não cobrar a entrega."
          inputMode="decimal"
          value={typed.fee}
          onChange={(event) => change('fee', event.target.value)}
          error={errors.fee}
        />
      </div>
    </form>
  );
}

interface CepInputProps {
  label: string;
  value: string;
  onChange(digits: string): void;
  error?: string;
}

function CepInput({ error, ...props }: CepInputProps) {
  const result = error ? ({ tone: 'error', message: error } as const) : undefined;
  return <CepField {...props} result={result} onComplete={() => {}} />;
}

function FormHeader({ area, isSaving }: { area?: Area; isSaving: boolean }) {
  const router = useRouter();
  const isReady = useIsReady();

  return (
    <header className={styles.header}>
      <div>
        <h1>{area ? 'Editar área' : 'Nova área'}</h1>
        {area && <p className={styles.subtitle}>{area.name}</p>}
      </div>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          unavailable={isSaving}
          onClick={() => router.push('/painel/areas')}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={!isReady} saving={isSaving}>
          Salvar área
        </Button>
      </div>
    </header>
  );
}

function SaveFailure({ failure }: { failure: ApiFailure }) {
  return (
    <Alert tone="error" title="Nada foi salvo">
      {failure.code === 'AREA_OVERLAP'
        ? getOverlapMessage(failure)
        : getFailureMessage(failure, 'salvar a área')}
    </Alert>
  );
}
