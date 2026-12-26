'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { sendToApi, type ApiFailure } from '../../../lib/api-client';
import { formatAmount } from '../../../lib/read-amount';
import { AREAS_PATH, type Area } from './areas';
import { readAreaForm, type AreaErrors, type AreaValues, type TypedArea } from './read-area-form';

export function useSaveArea(area: Area | undefined) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  // Kept for the next attempt, so that an area sent twice stays one.
  const newId = useRef<string>(undefined);
  const [typed, setTyped] = useState(() => toTyped(area));
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<AreaErrors>({});
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  function change(field: keyof TypedArea, value: string): void {
    setTyped((current) => ({ ...current, [field]: value }));
    // The error of a CEP belongs to the previous one. The other fields choose when to drop theirs.
    if (field === 'cepStart' || field === 'cepEnd') {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (isSaving) return;
    const read = readAreaForm(typed);
    setFailure(null);
    if ('errors' in read) return setErrors(read.errors);
    void save(read.values);
  }

  async function save(values: AreaValues): Promise<void> {
    setIsSaving(true);
    setErrors({});
    const refusal = area
      ? await sendToApi('PUT', `${AREAS_PATH}/${area.id}`, values)
      : await sendToApi('POST', AREAS_PATH, {
          id: (newId.current ??= crypto.randomUUID()),
          ...values,
        });
    if (refusal) {
      setIsSaving(false);
      return setFailure(refusal);
    }
    // In the place of the form: going back would open it again, as it was before saving.
    router.replace('/painel/areas');
  }

  return { form, typed, change, submit, isSaving, errors, failure };
}

function toTyped(area: Area | undefined): TypedArea {
  if (!area) return { name: '', cepStart: '', cepEnd: '', fee: '' };
  const { name, cepStart, cepEnd, feeCents } = area;
  return { name, cepStart, cepEnd, fee: formatAmount(feeCents) };
}
